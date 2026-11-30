# nnn-ical server
定期実行向けのバージョン。

Node.js 26 を使用します。サーバーの作業ディレクトリに `config.json` を置いてから、`pnpm build` と `node dist/index.mjs` を実行します。

```json
{
  "school": "s",
  "nextAuthSession": "N Lobby の __Secure-next-auth.session-token の値"
}
```

`school` には `n`、`s`、`r` のいずれかを指定します。`nextAuthSession` は初回の EESID 取得と期限切れ時の更新に使います。EESID と有効期限は、時間割とともに作業ディレクトリの `state.sqlite` に保存されます。同じ学校でもアカウントを切り替える場合は、作業ディレクトリを分けてください。

起動時と毎日午前3時に、前年度以降の一覧を確認します。時間割が取得済みの詳細ページは省略し、未掲載や取得に失敗した詳細は次回も確認します。時間割は東京時間で1年前の同じ日から将来分まで保存し、一覧に載らなくなった予定も保存期間内はカレンダーに含めます。生成した `schooling.ics` は従来の `/nnn-cal.ics` から配信します。
