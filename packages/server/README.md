# nnn-ical server
定期実行向けのバージョン。

Node.js 26 を使用します。サーバーの作業ディレクトリに `config.json` を置き、環境変数を設定してから、`pnpm build` と `node dist/index.mjs` を実行します。

```json
{
  "school": "s"
}
```

`school` には `n`、`s`、`r` のいずれかを指定します。

- `NLOBBY_SESSION` に N Lobby の `__Secure-next-auth.session-token` の値を設定します。初回の EESID 取得と期限切れ時の更新に使います。有効な EESID が保存されている間は省略できます。
- `SECRET` に配信 URL の `?s=` に指定する値を設定します。サーバーの起動に必須です。

EESID、有効期限、時間割、生成した ICS は作業ディレクトリの `state.sqlite` に保存されます。同じ学校でもアカウントを切り替える場合は、作業ディレクトリを分けてください。

起動時と毎日午前3時に、前年度以降の一覧を確認します。時間割が取得済みの詳細ページは省略し、未掲載や取得に失敗した詳細は次回も確認します。時間割は東京時間で1年前の同じ日から将来分まで保存し、一覧に載らなくなった予定も保存期間内はカレンダーに含めます。最後に保存した ICS は `/nnn-ical.ics?s=<SECRETの値>` から取得できます。

## Docker

[リポジトリの README](../../README.md#docker-compose-で起動) の手順で、サーバーと Chromium を Docker Compose で起動します。Compose は Chromium の起動を待ってからサーバーを起動します。サンドボックスを使うための `SYS_ADMIN` は Chromium コンテナに付与します。

サーバーが接続する DevTools の HTTP URL は `CHROMIUM_URL` で指定します。Compose では `http://chromium:9222` を設定しています。ローカルの Node.js で実行する場合は `CHROMIUM_URL` を省略すると Puppeteer がブラウザーを起動します。

設定ファイルの場所を変える場合は `CONFIG_PATH`、公開ポートを変える場合は `HOST_PORT` を設定します。
