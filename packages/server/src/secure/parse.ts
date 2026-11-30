import * as fs from "node:fs/promises";
import * as cheerio from "cheerio";
import type { DailySchedule, ScheduleItem } from "shared";

async function parseLocalFile() {
  try {
    // 1. 特定のファイルをUTF-8テキストとして読み込む
    const html = await fs.readFile("./output2.html", "utf-8");

    // 2. CheerioにHTMLを読み込ませる
    const $ = cheerio.load(html);

    const descriptionDiv = $("[data-entry-descriptions]").text();
    if (descriptionDiv) {
      const text = descriptionDiv.trim() || "";
      if (text.includes("未掲載") || text.includes("準備中")) {
        throw new Error(`スケジュールはまだ未掲載です`);
      }
    }

    const cards = $(".card-body").children().toArray();
    const result: DailySchedule[] = [];

    cards.forEach((card) => {
      const $child = $(card);

      const label = $child.find(".bold-dark");
      if (label && label.text()?.includes("実施期間")) {
        const periodSpan = $child.find("span");
        const periodText = periodSpan.text().trim() || "";
        const dateMatches = periodText.match(/\d{4}\/\d{1,2}\/\d{1,2}/g);

        if (!dateMatches || dateMatches.length < 2) {
          throw new Error(`実施期間の日付パースに失敗しました: ${periodText}`);
        }

        const startDate = new Date(dateMatches[0]);
        const endDate = new Date(dateMatches[1]);

        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
          throw new Error(
            `無効な実施期間 Date オブジェクトです: ${periodText}`,
          );
        }

        const year: number = startDate.getFullYear();

        const boldElements = Array.from($child.find(".bold-dark"));
        const venueLabel = boldElements.find((el) =>
          $(el).text().includes("会場／住所"),
        );
        const venueText = $(venueLabel).next().text().trim() || "";
        const tables = $child.find(".time-table");

        const dailySchedules: DailySchedule[] = tables
          .toArray()
          .map((table) => {
            const $table = $(table);

            const dateCaption = $table.find("caption").text().trim() || "";

            const dateMatch = dateCaption.match(/(\d{1,2})\/(\d{1,2})/);
            if (!dateMatch) {
              throw new Error(
                `caption からの日付取得に失敗しました: ${dateCaption}`,
              );
            }

            const month = parseInt(dateMatch[1], 10);
            const day = parseInt(dateMatch[2], 10);
            const scheduleDate = new Date(year, month - 1, day);

            if (isNaN(scheduleDate.getTime())) {
              throw new Error(
                `DailySchedule の Date 作成に失敗しました: ${year}/${month}/${day}`,
              );
            }

            const scheduleRows = $table.find("tbody tr");
            const rows: ScheduleItem[] = Array.from(scheduleRows).map((row) => {
              const $row = $(row);
              const cols = $row.find("td");
              const timeRangeText = $(cols[0]).text().trim() || "";
              const [startTimeStr, endTimeStr] = timeRangeText.split("〜");

              const buildDateTime = (timeStr: string | undefined): Date => {
                if (!timeStr) {
                  throw new Error(`時刻文字列が存在しません: ${timeRangeText}`);
                }
                const [hours, minutes] = timeStr.split(":").map(Number);
                const parsedDate = new Date(
                  year,
                  month - 1,
                  day,
                  hours,
                  minutes,
                );

                if (isNaN(parsedDate.getTime())) {
                  throw new Error(
                    `ScheduleItem の Date 作成に失敗しました: ${timeStr}`,
                  );
                }
                return parsedDate;
              };

              return {
                startAt: buildDateTime(startTimeStr),
                endAt: buildDateTime(endTimeStr),
                subject: $(cols[1]).text().trim() || "",
                location: $(cols[2]).text().trim() || "",
              };
            });

            rows.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

            return {
              date: scheduleDate,
              dateCaption: dateCaption,
              month: month,
              day: day,
              items: rows,
            };
          });
        result.push(...dailySchedules);
      }
    });
    return result;
  } catch (error) {
    console.error("ファイルの読み込みまたは解析に失敗しました:", error);
  }
}

parseLocalFile();
