import { readFileSync } from "node:fs";
import { load } from "cheerio";

const japanYearMonth = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "numeric",
});

export function listSchoolingUrls(html: string, pageUrl: string, fetchedAt = new Date()): string[] {
  const page = new URL(pageUrl);
  const dateParts = japanYearMonth.formatToParts(fetchedAt);
  const year = Number(dateParts.find(({ type }) => type === "year")?.value);
  const month = Number(dateParts.find(({ type }) => type === "month")?.value);
  const schoolYear = month < 4 ? year - 1 : year;

  const $ = load(html);
  const urls = new Set<string>();
  for (const section of $("#main > .d-grid.gap-4.pb-4")) {
    const $section = $(section);
    const heading = $section.children(".row").find("h2, h4").first().text().trim();
    const sectionYear = heading.match(/^(\d{4})\s*年度/);
    if (!sectionYear || Number(sectionYear[1]) < schoolYear) {
      continue;
    }

    for (const link of $section.find("a[href]")) {
      const url = URL.parse($(link).attr("href") ?? "", page);
      if (
        url?.origin === page.origin &&
        url.pathname === "/mypage/schooling/detail" &&
        /^\d+$/.test(url.searchParams.get("entryId") ?? "")
      ) {
        url.hash = "";
        urls.add(url.href);
      }
    }
  }
  return [...urls];
}

if (import.meta.main) {
  const [, , file, pageUrl] = process.argv;
  if (!file || !pageUrl) {
    console.error("Usage: node list-urls.ts <html-file> <page-url>");
    process.exitCode = 1;
  } else {
    for (const url of listSchoolingUrls(readFileSync(file, "utf8"), pageUrl)) {
      console.log(url);
    }
  }
}
