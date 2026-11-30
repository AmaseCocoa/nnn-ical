import { expect, test } from "vitest";
import { parseScheduleCards } from "../src/secure/parse";

test("カードの情報を保持し、日付と時刻の順に並べる", () => {
  const html = `
    <div data-entry-descriptions>公開済み</div>
    <div data-entry-descriptions>準備中</div>
    <section class="card-body">
      <div class="bold-dark">対象外のカード</div>
      <div class="bold-dark">実施期間</div><span>日付なし</span>
    </section>
    <section class="card-body">
      <div><b class="bold-dark">実施期間</b><span> 2026/11/30〜2026/12/2 </span></div>
      <div><b class="bold-dark">会場／住所</b><!-- comment --> <span> A &amp; B <strong>キャンパス</strong> </span></div>
      <table class="time-table"><caption> 12/2 (水) </caption></table>
      <table class="time-table">
        <caption> 11/30 (月) </caption>
        <thead><tr><th>時間</th></tr></thead>
        <tr><td> 13:00〜14:00 </td><td> 理科 </td><td> 2 </td></tr>
        <tr><td> 9:05〜10:00 </td><td> 数学 </td></tr>
        <tfoot><tr><td>備考</td></tr></tfoot>
      </table>
    </section>
    <section class="card-body">
      <b class="bold-dark">実施期間</b><span>2025/1/1〜2025/1/2</span>
    </section>`;

  expect(parseScheduleCards(html)).toEqual([
    {
      year: 2026,
      venue: "A & B キャンパス",
      period: { start: new Date(2026, 10, 30), end: new Date(2026, 11, 2) },
      schedules: [
        {
          date: new Date(2026, 10, 30), dateCaption: "11/30 (月)", month: 11, day: 30,
          items: [
            { startAt: new Date(2026, 10, 30, 9, 5), endAt: new Date(2026, 10, 30, 10), subject: "数学", location: "" },
            { startAt: new Date(2026, 10, 30, 13), endAt: new Date(2026, 10, 30, 14), subject: "理科", location: "2" },
          ],
        },
        { date: new Date(2026, 11, 2), dateCaption: "12/2 (水)", month: 12, day: 2, items: [] },
      ],
    },
    {
      year: 2025,
      venue: "",
      period: { start: new Date(2025, 0, 1), end: new Date(2025, 0, 2) },
      schedules: [],
    },
  ]);
});

test("テンプレートの中身を抽出対象から除く", () => {
  const html = `
    <template><div data-entry-descriptions>未掲載</div></template>
    <div data-entry-descriptions><template>準備中</template>公開済み</div>
    <div class="card-body">
      <b class="bold-dark">実施期間</b><span>2026/1/1〜2026/1/2</span>
      <b class="bold-dark">会場／住所</b><p>A<template>B</template>校</p>
      <template><table class="time-table"><caption>未定</caption></table></template>
    </div>`;

  expect(parseScheduleCards(html)).toMatchObject([{ venue: "A校", schedules: [] }]);
});

test.each(["未掲載", "準備中"])("掲載状況が%sなら解析を中止する", (status) => {
  const html = `<div data-entry-descriptions>日程は <b>${status}</b> です</div>`;
  expect(() => parseScheduleCards(html)).toThrow("スケジュールはまだ未掲載です");
});

test.each([
  ["未定</span><span>2026/1/1〜2026/1/2", "", /実施期間の日付パースに失敗/],
  ["2026/13/1〜2026/1/2", "", /無効な実施期間/],
  ["2026/1/1〜2026/1/2", "<caption>未定</caption>", /caption からの日付取得に失敗/],
  ["2026/1/1〜2026/1/2", "<caption>1/1</caption><tr><td>9:00</td></tr>", /時刻文字列が存在しません/],
  ["2026/1/1〜2026/1/2", "<caption>1/1</caption><tr><td>未定〜10:00</td></tr>", /ScheduleItem の Date 作成に失敗/],
])("不正な予定を解析エラーとして扱う (%#)", (period, table, error) => {
  const html = `<section class="card-body">
    <b class="bold-dark">実施期間</b><span>${period}</span>
    <table class="time-table">${table}</table>
  </section>`;
  expect(() => parseScheduleCards(html)).toThrow(error);
});
