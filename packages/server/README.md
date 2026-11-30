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

リポジトリのルートでイメージをビルドします。

```sh
docker build -f packages/server/Dockerfile -t nnn-ical-server .
```

`config.json` を `/app/config.json` に読み取り専用で渡し、`DATA_DIR` を永続ボリュームへ割り当てて起動します。`SECRET` は環境変数で指定してください。

```sh
docker run -d --name nnn-ical-server \\
  -p 8787:8787 \\
  -e SECRET='配信URLの秘密値' \\
  -e NLOBBY_SESSION='N Lobbyのセッション値' \\
  -v "$PWD/config.json:/app/config.json:ro" \\
  -v nnn-ical-data:/data \\
  nnn-ical-server
```

`NLOBBY_SESSION` は有効な EESID がデータベースに保存済みであれば省略できます。
