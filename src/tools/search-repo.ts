import { z } from "zod";
import { readFileSync } from "fs";
import { join } from "path";
import { syncRepositories, type ReposConfig } from "../utils/git.js";
import { searchInDirectories, type SearchResult } from "../utils/search.js";

export const SearchRepoInputSchema = z.object({
  query: z.string().describe("検索語句"),
  filePattern: z.string().optional().describe("ファイルパターン (例: *.ts)"),
});

export type SearchRepoInput = z.infer<typeof SearchRepoInputSchema>;

export const searchRepoTool = {
  name: "search_repo",
  description:
    "repos.jsonに登録されたリポジトリを横断検索します。検索前に自動でgit pullして最新化します。",
  inputSchema: {
    type: "object" as const,
    properties: {
      query: {
        type: "string",
        description: "検索語句",
      },
      filePattern: {
        type: "string",
        description: "ファイルパターン (例: *.ts)",
      },
    },
    required: ["query"],
  },
};

function loadReposConfig(): ReposConfig {
  const configPath = join(process.cwd(), "repos.json");
  const content = readFileSync(configPath, "utf-8");
  return JSON.parse(content) as ReposConfig;
}

export async function handleSearchRepo(
  args: unknown
): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  try {
    const input = SearchRepoInputSchema.parse(args);

    const config = loadReposConfig();
    const repoPaths = syncRepositories(config);

    // リポジトリが1つも同期できなかった場合
    if (repoPaths.length === 0) {
      return {
        content: [
          {
            type: "text" as const,
            text:
              "❌ エラー: リポジトリを1つも同期できませんでした。\n\n" +
              "repos.jsonの設定を確認してください。",
          },
        ],
      };
    }

    const results: SearchResult[] = searchInDirectories(repoPaths, {
      query: input.query,
      filePattern: input.filePattern,
    });

    const response = {
      totalMatches: results.length,
      results: results.slice(0, 100),
    };

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(response, null, 2),
        },
      ],
    };
  } catch (error: any) {
    // Zodのバリデーションエラー
    if (error.name === "ZodError") {
      return {
        content: [
          {
            type: "text" as const,
            text:
              "❌ パラメータエラー: " + JSON.stringify(error.errors, null, 2),
          },
        ],
      };
    }

    // その他のエラー（Git関連のエラーを含む）
    return {
      content: [
        {
          type: "text" as const,
          text: "❌ エラーが発生しました:\n\n" + error.message,
        },
      ],
    };
  }
}
