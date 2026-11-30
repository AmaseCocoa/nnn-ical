import { load } from "cheerio";
import type { CardData, DailySchedule, ScheduleItem } from "shared";

export function parseScheduleCards(html: string): CardData[] {
  const $ = load(html);
  // ブラウザーの DOM では template.content は要素の子孫に含まれない。
  $("template").filter((_, element) => element.namespace === "http://www.w3.org/1999/xhtml").empty();

  const description = $("[data-entry-descriptions]").first().text().trim();
  if (description.includes("未掲載") || description.includes("準備中")) {
    throw new Error("スケジュールはまだ未掲載です");
  }

  const cards: CardData[] = [];
  for (const card of $(".card-body").toArray()) {
    const $card = $(card);
    const labels = $card.find(".bold-dark");
    if (!labels.first().text().includes("実施期間")) {
      continue;
    }

    const periodText = $card.find("span").first().text().trim();
    const dates = periodText.match(/\d{4}\/\d{1,2}\/\d{1,2}/g);
    if (!dates || dates.length < 2) {
      throw new Error(`実施期間の日付パースに失敗しました: ${periodText}`);
    }

    const start = new Date(dates[0]);
    const end = new Date(dates[1]);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new Error(`無効な実施期間 Date オブジェクトです: ${periodText}`);
    }

    const year = start.getFullYear();
    const venueLabel = labels.toArray().find((label) =>
      $(label).text().includes("会場／住所"),
    );
    const venue = $(venueLabel).next().text().trim();

    const schedules: DailySchedule[] = $card.find(".time-table").toArray().map((table) => {
      const $table = $(table);
      const dateCaption = $table.find("caption").first().text().trim();
      const dateMatch = dateCaption.match(/(\d{1,2})\/(\d{1,2})/);
      if (!dateMatch) {
        throw new Error(`caption からの日付取得に失敗しました: ${dateCaption}`);
      }

      const month = Number(dateMatch[1]);
      const day = Number(dateMatch[2]);
      const date = new Date(year, month - 1, day);
      if (Number.isNaN(date.getTime())) {
        throw new Error(`DailySchedule の Date 作成に失敗しました: ${year}/${month}/${day}`);
      }

      const items: ScheduleItem[] = $table.find("tbody tr").toArray().map((row) => {
        const cells = $(row).find("td");
        const timeRange = cells.eq(0).text().trim();
        const [startTime, endTime] = timeRange.split("〜");

        const buildDateTime = (time: string | undefined): Date => {
          if (!time) {
            throw new Error(`時刻文字列が存在しません: ${timeRange}`);
          }

          const [hours, minutes] = time.split(":").map(Number);
          const dateTime = new Date(year, month - 1, day, hours, minutes);
          if (Number.isNaN(dateTime.getTime())) {
            throw new Error(`ScheduleItem の Date 作成に失敗しました: ${time}`);
          }
          return dateTime;
        };

        return {
          startAt: buildDateTime(startTime),
          endAt: buildDateTime(endTime),
          subject: cells.eq(1).text().trim(),
          location: cells.eq(2).text().trim(),
        };
      });

      items.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
      return { date, dateCaption, month, day, items };
    });

    schedules.sort((a, b) => a.date.getTime() - b.date.getTime());
    cards.push({ year, venue, period: { start, end }, schedules });
  }

  return cards;
}
