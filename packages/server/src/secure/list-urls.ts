import { JSDOM } from "jsdom";

const japanYearMonth = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "numeric",
});

export function listSchoolingUrls(
  html: string,
  pageUrl: string,
  fetchedAt = new Date(),
  schoolYearsBack = 0,
): string[] {
  const page = new URL(pageUrl);
  const dateParts = japanYearMonth.formatToParts(fetchedAt);
  const year = Number(dateParts.find(({ type }) => type === "year")?.value);
  const month = Number(dateParts.find(({ type }) => type === "month")?.value);
  const schoolYear = month < 4 ? year - 1 : year;

  const fragment = JSDOM.fragment(html);
  const urls = new Set<string>();
  for (const section of fragment.querySelectorAll("#main > .d-grid.gap-4.pb-4")) {
    const heading = section.querySelector(":scope > .row :is(h2, h4)");
    const sectionYear = heading?.textContent?.trim().match(/^(\d{4})\s*年度/);
    if (!sectionYear || Number(sectionYear[1]) < schoolYear - schoolYearsBack) {
      continue;
    }

    for (const link of section.querySelectorAll("a[href]")) {
      const url = URL.parse(link.getAttribute("href") ?? "", page);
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

