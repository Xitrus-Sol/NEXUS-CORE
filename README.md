# NEXUS CORE

友人・知人間で利用する、招待制の情報統合プラットフォームです。地理情報、資料管理、情報共有を一つのWebアプリにまとめることを目指しています。

現在使える機能は地図です。アカウント認証はまだありません。

## 地図

- 地図は[地理院タイル](https://maps.gsi.go.jp/development/ichiran.html)(標準、淡色、写真)を国土地理院のサーバーから直接読み込みます。画面の出典表示は消さないでください。
- 現在地とマーカーは端末内だけで使い、サーバーには送りません。マーカーはブラウザの `localStorage` に保存します。
- 地図画像のオフライン保存はしていません。

## 構成

| 場所 | 内容 |
| --- | --- |
| `src/` | 画面(React、TypeScript) |
| `worker/` | API(Cloudflare Workers、Hono)。`/api/*` のみを処理 |
| `public/` | アイコンとHTTPヘッダー設定 |
| `vite.config.ts` | ビルドとPWAの設定 |
| `cloudflare.config.ts` | Cloudflare Workersの設定 |

データベースはCloudflare D1、ファイル保存はCloudflare R2を予定しています。

## 開発

Node.js 22.19以上が必要です。

```sh
npm install
npm run dev        # 開発サーバー
npm run typecheck  # 型チェック
npm test           # テスト
npm run build      # ビルド
npm run preview    # ビルド結果の確認(PWAの動作確認はこちら)
```

## 公開

Cloudflareの「Workers & Pages」で「Create application」からこのリポジトリを接続し、次のように設定します。以後、`main` への反映で自動的に公開されます。

| 項目 | 値 |
| --- | --- |
| Worker名 | `nexus-core` |
| Build command | `npm run build` |
| Deploy command | `npx cf deploy --prebuilt` |

## 公開リポジトリでの注意

利用者データ、招待コード、位置情報、パスワード、APIキーはコミットしないでください。秘密の値はCloudflareのSecretsに保存し、手元では `.dev.vars` を使います。

`src/` と `public/` の内容は、ログイン前の人も含めて誰でも取得できます。保護が必要な情報は、必ず認証済みのAPIから返します。

## ライセンス

ソースコードは [Apache License 2.0](LICENSE) で提供します。サービスへのアクセス権限と利用者データの管理は、このライセンスとは別に定めます。
