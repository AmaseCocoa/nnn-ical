import { expect, test, vi } from "vitest";
import { fetchSchoolingData } from "../src/secure/scraper";

function card(venue: string, rows: [string, string][]) {
  return `
    <section class="card-body">
      <b class="bold-dark">実施期間</b><span>2026/11/30〜2026/12/1</span>
      <b class="bold-dark">会場／住所</b><span>${venue}</span>
      <table class="time-table">
        <caption>11/30</caption>
        ${rows.map(([time, subject]) => `<tr><td>${time}</td><td>${subject}</td><td>1</td></tr>`).join("")}
      </table>
    </section>`;
}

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
