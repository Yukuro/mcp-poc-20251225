import { execSync } from "child_process";
import { basename } from "path";

export interface SearchResult {
  repo: string;
  file: string;
  line: number;
  content: string;
}

export interface SearchOptions {
  query: string;
  filePattern?: string;
}

export function searchInDirectory(
  dirPath: string,
  options: SearchOptions
): SearchResult[] {
  const { query, filePattern } = options;
  const results: SearchResult[] = [];
  const repoName = basename(dirPath);

  try {
    const grepArgs = ["-rn", "--include", filePattern || "*"];
    const pattern = query.replace(/"/g, '\\"');

    const command = filePattern
      ? `grep -rn --include="${filePattern}" "${pattern}" .`
      : `grep -rn "${pattern}" .`;

    const output = execSync(command, {
      cwd: dirPath,
      stdio: ["pipe", "pipe", "pipe"],
      maxBuffer: 10 * 1024 * 1024,
    }).toString();

    const lines = output.trim().split("\n").filter(Boolean);

    for (const line of lines) {
      const match = line.match(/^\.\/(.+?):(\d+):(.*)$/);
      if (match) {
        results.push({
          repo: repoName,
          file: match[1],
          line: parseInt(match[2], 10),
          content: match[3].trim(),
        });
      }
    }
  } catch {
    // grep結果なし or エラー時は空配列
  }

  return results;
}

export function searchInDirectories(
  dirPaths: string[],
  options: SearchOptions
): SearchResult[] {
  const allResults: SearchResult[] = [];

  for (const dirPath of dirPaths) {
    const results = searchInDirectory(dirPath, options);
    allResults.push(...results);
  }

  return allResults;
}
