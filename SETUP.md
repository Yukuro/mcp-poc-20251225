# my-mcp セットアップガイド

このドキュメントでは、`my-mcp` MCPサーバーの導入方法とテスト方法について説明します。

## 概要

`my-mcp` は、複数のGitリポジトリを横断検索できるModel Context Protocol (MCP) サーバーです。検索前に自動的に `git pull` を実行し、最新の状態で検索を行います。

## 前提条件

- Node.js 18.0.0 以上
- npm または yarn
- Git

## インストール方法

### 1. npmパッケージとしてインストール（公開されている場合）

```bash
npm install -g my-mcp
```

または、ローカルでビルドする場合：

### 2. ローカルビルド

```bash
# リポジトリのクローン（または既存のディレクトリで）
cd /path/to/my-mcp

# 依存関係のインストール
npm install

# TypeScriptのビルド
npm run build
```

## 設定

### repos.json の設定

プロジェクトルートに `repos.json` ファイルを作成し、検索対象のリポジトリを登録します。

```json
{
  "repositories": [
    {
      "name": "my-project",
      "url": "https://github.com/username/my-project.git"
    },
    {
      "name": "another-repo",
      "url": "https://github.com/username/another-repo.git"
    }
  ]
}
```

## MCPクライアントでの設定

### Claude Desktop での設定例

Claude Desktop の設定ファイル（`~/Library/Application Support/Claude/claude_desktop_config.json`）に以下を追加します：

```json
{
  "mcpServers": {
    "my-mcp": {
      "command": "node",
      "args": ["/path/to/my-mcp/dist/index.js"],
      "cwd": "/path/to/my-mcp"
    }
  }
}
```

または、グローバルインストールした場合：

```json
{
  "mcpServers": {
    "my-mcp": {
      "command": "my-mcp"
    }
  }
}
```

### その他のMCPクライアント

他のMCPクライアントでも、stdio通信をサポートしていれば同様に設定できます。

## テスト方法

### 1. 開発モードでの起動テスト

```bash
npm run dev
```

このコマンドで、TypeScriptを直接実行してサーバーが起動するか確認できます。

### 2. ビルド後の起動テスト

```bash
npm run build
npm start
```

### 3. MCP Inspector を使用したテスト

MCP Inspector を使用すると、MCPサーバーの動作を詳細にテストできます。

> **重要**: MCP Inspector は自動的にサーバーを起動するため、`npm run dev` を実行している場合は停止してください。

```bash
# まず、ビルドを実行
npm run build

# MCP Inspectorを起動（サーバーも自動的に起動されます）
npx @modelcontextprotocol/inspector node dist/index.js
```

コマンドを実行すると、以下のような出力が表示されます：

```
⚙️ Proxy server listening on 127.0.0.1:6277
🔑 Session token: [長いトークン文字列]

🔗 Open inspector with token pre-filled:
   http://localhost:6274/?MCP_PROXY_AUTH_TOKEN=[トークン]

🔍 MCP Inspector is up and running at http://127.0.0.1:6274 🚀
```

> **重要**: 表示された **トークン付きURL** をブラウザで開いてください。通常の http://localhost:6274 では認証エラーになります。

**接続手順:**

1. **トークン付きURL** をブラウザで開く
   - ターミナルに表示された `http://localhost:6274/?MCP_PROXY_AUTH_TOKEN=...` の URL をコピー
   - ブラウザで開く（自動的に認証されます）
   
   または、手動で認証する場合：
   - http://localhost:6274 を開く
   - **Configuration** タブでセッショントークンを入力
   - **Connect** ボタンをクリック

2. 接続後、左側のパネルに **Tools** タブが表示されます

3. **ツール一覧の確認**: 
   - `search_repo` ツールが表示されることを確認
   - ツールの説明とパラメータが正しく表示されることを確認

4. **検索テスト**: 
   - `search_repo` ツールをクリック
   - `query` パラメータに検索語句を入力（例: `function`）
   - オプションで `filePattern` を指定（例: `*.ts`）
   - **Execute** ボタンをクリックして実行
   - 右側のパネルに検索結果が表示されることを確認

### 4. 手動テスト（stdio通信）

以下のようなJSONをstdinに送信してテストすることもできます：

```bash
node dist/index.js
```

起動後、以下のJSONを入力：

```json
{"jsonrpc":"2.0","id":1,"method":"tools/list"}
```

次に、検索を実行：

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"search_repo","arguments":{"query":"function","filePattern":"*.ts"}}}
```

### 5. 実際のMCPクライアントでのテスト

Claude Desktop などのMCPクライアントで：

1. 設定ファイルを更新
2. クライアントを再起動
3. チャットで「リポジトリを検索して」などと依頼
4. `search_repo` ツールが使用されることを確認

## トラブルシューティング

### サーバーが起動しない

- Node.js のバージョンを確認（18.0.0以上が必要）
- `npm install` が正常に完了しているか確認
- `npm run build` でビルドエラーがないか確認

### 検索結果が返ってこない

- `repos.json` が正しく設定されているか確認
- リポジトリのクローンに必要な権限があるか確認（SSH鍵、アクセストークンなど）
- `repos` ディレクトリが作成され、リポジトリがクローンされているか確認

### git pull が失敗する

- Gitの認証情報が正しく設定されているか確認
- ネットワーク接続を確認
- リポジトリのURLが正しいか確認

## 開発

### ディレクトリ構成

```
my-mcp/
├── src/
│   ├── index.ts          # メインエントリーポイント
│   ├── tools/
│   │   └── search-repo.ts # 検索ツールの実装
│   └── utils/
│       ├── git.ts         # Git操作ユーティリティ
│       └── search.ts      # 検索ユーティリティ
├── dist/                  # ビルド出力
├── repos/                 # クローンされたリポジトリ
├── repos.json            # リポジトリ設定
└── package.json
```

### 利用可能なツール

#### search_repo

複数のGitリポジトリを横断検索します。

**パラメータ:**
- `query` (必須): 検索語句
- `filePattern` (オプション): ファイルパターン（例: `*.ts`, `*.md`）

**動作:**
1. `repos.json` から設定を読み込み
2. 各リポジトリで `git pull` を実行（初回は `git clone`）
3. 指定された条件で検索を実行
4. 最大100件の結果を返却

## ライセンス

MIT
