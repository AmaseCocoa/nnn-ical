# nnn-ical

N Lobby のスクーリング時間割を iCalendar（`.ics`）に変換するツールです。ブラウザで使う UserScript と、定期取得してカレンダーを配信するサーバー版があります。

> [!IMPORTANT]
> 本ツールは角川ドワンゴ学園とは無関係の非公式ツールです。利用は自己責任でお願いします。

## ブラウザ版

UserScript に対応したブラウザ拡張機能をインストールし、次のスクリプトを登録してください。スマートフォンには対応していません。

[UserScript をインストール](https://amasecocoa.github.io/nnn-ical/script.user.js)

## サーバー版

サーバー版は時間割を定期取得し、カレンダーアプリから購読できる ICS URL を配信します。設定項目、更新動作、Docker を使わない起動方法は [サーバー版の README](packages/server/README.md) を参照してください。

### Docker Compose で起動

リポジトリのルートに `config.json` を作成します。

```json
{
  "school": "s"
}
```

`school` は `n`、`s`、`r` のいずれかです。同じディレクトリの `.env` にカレンダー URL の認証用文字列を `SECRET` として設定します。初回取得や EESID の更新に使う N Lobby のセッションは `NLOBBY_SESSION` に設定します。

```sh
docker compose up -d --build
```

`NLOBBY_SESSION` は有効な EESID が保存済みであれば省略できます。ICS は `http://localhost:8787/nnn-ical.ics?s=<SECRETの値>` で購読できます。`nnn-ical-data` ボリュームにはセッションと取得済みデータが保存されます。Chromium の DevTools ポートは Compose のネットワーク内で使い、ホストには公開しません。

GitHub Release を公開すると、UserScript を GitHub Pages に配置し、同じリリースタグと `latest` のサーバーイメージを GHCR に公開します。サーバーイメージを単体で起動する場合は、別途起動した Chromium の URL を `CHROMIUM_URL` に指定します。

## 開発

Node.js 26 と pnpm 12 が必要です。リポジトリのルートでブラウザ版またはサーバー版をビルドできます。

```sh
pnpm --filter nnn-ical build
pnpm --filter server build
```

## ライセンス

[MIT License](LICENSE)
