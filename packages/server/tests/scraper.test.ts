import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { listSchoolingUrls } from "../src/secure/list-urls";
import { fetchSchoolingData } from "../src/secure/scraper";
import { SchoolingStore } from "../src/store";

function card(venue: string, rows: [string, string][], date = "2026/11/30") {
  return `
    <section class="card-body">
      <b class="bold-dark">実施期間</b><span>${date}〜${date}</span>
      <b class="bold-dark">会場／住所</b><span>${venue}</span>
      <table class="time-table">
        <caption>${date.slice(5)}</caption>
        ${rows.map(([time, subject]) => `<tr><td>${time}</td><td>${subject}</td><td>1</td></tr>`).join("")}
      </table>
    </section>`;
}

test("年度とオリジンで詳細URLを絞り込み、テンプレートのリンクは除く", () => {
  const html = `<main id="main">
    <div class="d-grid gap-4 pb-4">
      <div class="row"><h2>2026年度</h2></div>
      <a href="/mypage/schooling/detail?entryId=1">昨年度</a>
    </div>
    <div class="d-grid gap-4 pb-4">
      <div class="row"><div><h4><template>2026年度</template>2027年度</h4></div></div>
      <a href="./detail?entryId=2#one">詳細</a>
      <a href="./detail?entryId=2#two">同じ詳細</a>
      <template><a href="./detail?entryId=3">未表示</a></template>
      <a href="./detail?entryId=invalid">無効なID</a>
      <a href="https://example.test/mypage/schooling/detail?entryId=4">別オリジン</a>
    </div>
  </main>`;
  const pageUrl = "https://s-secure.nnn.ed.jp/mypage/schooling/top";
  const aprilInTokyo = new Date("2027-03-31T15:00:00Z");

  expect(listSchoolingUrls(html, pageUrl, aprilInTokyo)).toEqual([
    "https://s-secure.nnn.ed.jp/mypage/schooling/detail?entryId=2",
  ]);
});

test("複数の詳細ページから同じUIDの授業を除く", async () => {
  const top = `
    <main id="main">
      <div class="d-grid gap-4 pb-4">
        <div class="row"><h2>9999年度一年次</h2></div>
        <a href="/mypage/schooling/detail?entryId=1">詳細1</a>
        <a href="/mypage/schooling/detail?entryId=2">詳細2</a>
      </div>
    </main>`;
  const first = card("東京キャンパス", [["9:00〜10:00", "数学"]]);
  const second = card("東京", [
    ["9:00〜10:00", "数学（別表記）"],
    ["10:00〜11:00", "英語"],
  ]) + first + card("大阪キャンパス", [["9:00〜10:00", "理科"]]);

  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(new Response(top))
    .mockResolvedValueOnce(new Response(first))
    .mockResolvedValueOnce(new Response(second)));
  try {
    const result = await fetchSchoolingData({ school: "s", eesid: "test" });
    expect(result.map(({ venue, schedules }) => [
      venue,
      schedules.map(({ items }) => items.map(({ subject }) => subject)),
    ])).toEqual([
      ["東京キャンパス", [["数学"]]],
      ["東京", [["英語"]]],
      ["大阪キャンパス", [["理科"]]],
    ]);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("再起動後は取得済みの詳細を再利用し、未掲載の詳細だけを再取得する", async () => {
  const directory = mkdtempSync(join(tmpdir(), "nnn-ical-"));
  const dbPath = join(directory, "state.sqlite");
  const top = `<main id="main"><div class="d-grid gap-4 pb-4">
    <div class="row"><h2>2026年度一年次</h2></div>
    <a href="/mypage/schooling/detail?entryId=1">詳細1</a>
    <a href="/mypage/schooling/detail?entryId=2">詳細2</a>
  </div></main>`;
  const request = vi.fn()
    .mockResolvedValueOnce(new Response(top))
    .mockResolvedValueOnce(new Response(card("東京", [["9:00〜10:00", "数学"]])))
    .mockResolvedValueOnce(new Response('<div data-entry-descriptions>未掲載</div>'))
    .mockResolvedValueOnce(new Response(top))
    .mockResolvedValueOnce(new Response(card("大阪", [["9:00〜10:00", "理科"]])));
  const config = { school: "s", eesid: "test" } as const;
  const now = new Date("2026-11-30T00:00:00+09:00");
  vi.stubGlobal("fetch", request);

  try {
    {
      using store = new SchoolingStore(dbPath);
      const first = await fetchSchoolingData(config, store, now);
      expect(first.map(({ venue }) => venue)).toEqual(["東京"]);
    }
    using store = new SchoolingStore(dbPath);
    const second = await fetchSchoolingData(config, store, now);
    expect(second.map(({ venue }) => venue)).toEqual(["東京", "大阪"]);
    expect(second[0].schedules[0].items[0].startAt).toEqual(new Date(2026, 10, 30, 9));
    expect(request.mock.calls.slice(3).map(([url]) => new URL(url).searchParams.get("entryId")))
      .toEqual([null, "2"]);
  } finally {
    vi.unstubAllGlobals();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("東京の日付で1年前を境に履歴を削除し、詳細の取得済み状態を維持する", async () => {
  using store = new SchoolingStore(":memory:");
  const top = `<main id="main"><div class="d-grid gap-4 pb-4">
    <div class="row"><h2>2026年度一年次</h2></div>
    <a href="/mypage/schooling/detail?entryId=1">詳細1</a>
  </div></main>`;
  const detail = card("東京", [["9:00〜10:00", "数学"]], "2026/4/1")
    + card("大阪", [["9:00〜10:00", "理科"]], "2026/4/2");
  const request = vi.fn()
    .mockResolvedValueOnce(new Response(top))
    .mockResolvedValueOnce(new Response(detail))
    .mockResolvedValueOnce(new Response(top.replace("2026年度", "2025年度")));
  vi.stubGlobal("fetch", request);
  const config = { school: "s", eesid: "test" } as const;

  try {
    const firstRun = new Date("2027-04-01T00:00:00+09:00");
    const initial = await fetchSchoolingData(config, store, firstRun);
    expect(initial.map(({ venue }) => venue)).toEqual(["東京", "大阪"]);
    const result = await fetchSchoolingData(config, store, new Date("2027-04-01T15:00:00Z"));
    expect(result.map(({ venue }) => venue)).toEqual(["大阪"]);
    expect(store.hasSchooling("s", "1")).toBe(true);
    expect(store.readSchooling("s", firstRun)?.map(({ venue }) => venue))
      .toEqual(["大阪"]);
    expect(request).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllGlobals();
  }
});
