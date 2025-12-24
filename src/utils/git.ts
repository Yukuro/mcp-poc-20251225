import { execSync } from "child_process";
import { existsSync } from "fs";
import { join } from "path";

export interface Repository {
  name: string;
  url: string;
}

export interface ReposConfig {
  repositories: Repository[];
}

export function getReposDir(): string {
  return join(process.cwd(), "repos");
}

export function pullRepository(repoPath: string): void {
  try {
    execSync("git pull --ff-only", {
      cwd: repoPath,
      stdio: "pipe",
    });
  } catch {
    // pull失敗時は無視（ネットワークエラー等）
  }
}

export function cloneRepository(url: string, targetPath: string): void {
  try {
    execSync(`git clone --depth 1 "${url}" "${targetPath}"`, {
      stdio: "pipe",
    });
  } catch (error: any) {
    const stderr = error.stderr?.toString() || "";
    const message = error.message || "";
    const fullError = stderr + message;

    // SSH認証エラーの検出
    if (
      fullError.includes("Permission denied") ||
      fullError.includes("publickey") ||
      fullError.includes("authentication failed")
    ) {
      throw new Error(
        `SSH認証に失敗しました（リポジトリ: ${url}）\n\n` +
        `プライベートリポジトリにアクセスする場合は、以下を確認してください：\n` +
        `1. SSH鍵がGitHubに登録されているか確認: https://github.com/settings/keys\n` +
        `2. パスフレーズ保護された鍵を使用している場合は、ssh-agentに鍵を追加してください：\n` +
        `   ssh-add ~/.ssh/id_ed25519  # または使用している鍵のパス\n` +
        `3. SSH接続をテスト：\n` +
        `   ssh -T git@github.com\n\n` +
        `元のエラー: ${stderr || message}`
      );
    }

    // ネットワークエラーの検出
    if (
      fullError.includes("Could not resolve host") ||
      fullError.includes("Connection timed out") ||
      fullError.includes("Network is unreachable")
    ) {
      throw new Error(
        `ネットワークエラーが発生しました（リポジトリ: ${url}）\n\n` +
        `インターネット接続を確認してください。\n\n` +
        `元のエラー: ${stderr || message}`
      );
    }

    // その他のエラー
    throw new Error(
      `リポジトリのクローンに失敗しました（リポジトリ: ${url}）\n\n` +
      `元のエラー: ${stderr || message}`
    );
  }
}

export function syncRepositories(config: ReposConfig): string[] {
  const reposDir = getReposDir();
  const syncedPaths: string[] = [];
  const errors: Array<{ repo: string; error: string }> = [];

  for (const repo of config.repositories) {
    const repoPath = join(reposDir, repo.name);

    try {
      if (existsSync(repoPath)) {
        pullRepository(repoPath);
      } else {
        cloneRepository(repo.url, repoPath);
      }
      syncedPaths.push(repoPath);
    } catch (error: any) {
      // エラーを記録するが、他のリポジトリの処理は続行
      errors.push({
        repo: repo.name,
        error: error.message,
      });
    }
  }

  // すべてのリポジトリで失敗した場合はエラーをスロー
  if (syncedPaths.length === 0 && errors.length > 0) {
    const errorMessages = errors
      .map((e) => `- ${e.repo}:\n  ${e.error}`)
      .join("\n\n");
    throw new Error(
      `すべてのリポジトリの同期に失敗しました:\n\n${errorMessages}`
    );
  }

  // 一部のリポジトリで失敗した場合は警告を出力（stderrに）
  if (errors.length > 0) {
    const errorMessages = errors
      .map((e) => `- ${e.repo}: ${e.error.split("\n")[0]}`)
      .join("\n");
    console.warn(`⚠️ 一部のリポジトリで同期に失敗しました:\n${errorMessages}`);
  }

  return syncedPaths;
}
