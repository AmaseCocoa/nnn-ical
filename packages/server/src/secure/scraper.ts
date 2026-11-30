import type { School } from "../config";
import type { CardData } from "shared";
import type { SchoolingStore } from "../store";
import { listSchoolingUrls } from "./list-urls";
import { parseScheduleCards } from "./parse";
import { generateUid } from "../../../shared/src/ical";

type SecureConfig = { school: School; eesid: string };
type FetchDetail =
  | { url: string; success: true; data: string }
  | { url: string; success: false; data: { status: number } };

export class SchoolingRequestError extends Error {
  constructor(readonly status: number) {
    super(`スクーリング一覧を取得できませんでした (HTTP ${status})`);
  }

  get authenticationFailed() {
    return this.status === 401 || this.status === 403;
  }
}

export async function fetchNSRSecureWithCookie(data: SecureConfig & { path: string }): Promise<FetchDetail> {
  const url = new URL(data.path, `https://${data.school}-secure.nnn.ed.jp`);
  const response = await fetch(url.href, { headers: { Cookie: `EESID=${data.eesid}` } });

  if (response.redirected) {
    const finalUrl = new URL(response.url);
    if (finalUrl.origin !== url.origin || !finalUrl.pathname.startsWith("/mypage/schooling/")) {
      await response.body?.cancel();
      return { url: url.href, success: false, data: { status: 401 } };
    }
  }

  if (!response.ok) {
    await response.body?.cancel();
    return { url: url.href, success: false, data: { status: response.status } };
  }

  return { url: response.url || url.href, success: true, data: await response.text() };
}

export async function deduplicateSchooling(cards: CardData[]): Promise<CardData[]> {
  const seenUids = new Set<string>();
  for (const card of cards) {
    for (const schedule of card.schedules) {
      const uniqueItems: typeof schedule.items = [];
      for (const item of schedule.items) {
        const uid = await generateUid(card.venue, item.startAt);
        if (seenUids.has(uid)) continue;
        seenUids.add(uid);
        uniqueItems.push(item);
      }
      schedule.items = uniqueItems;
    }
    card.schedules = card.schedules.filter(({ items }) => items.length > 0);
  }
  return cards.filter(({ schedules }) => schedules.length > 0);
}

export async function fetchSchoolingData(
  config: SecureConfig,
  store?: SchoolingStore,
  now = new Date(),
): Promise<CardData[]> {
  const list = await fetchNSRSecureWithCookie({ ...config, path: "/mypage/schooling/top" });
  if (!list.success) throw new SchoolingRequestError(list.data.status);

  const urls = listSchoolingUrls(list.data, list.url, now, store ? 1 : 0);
  const cards: CardData[] = [];
  for (const url of urls) {
    const detailUrl = new URL(url);
    // listSchoolingUrls only returns detail links with a numeric entryId.
    const entryId = detailUrl.searchParams.get("entryId")!;
    if (store?.hasSchooling(config.school, entryId)) continue;

    let detailCards: CardData[];
    try {
      const detail = await fetchNSRSecureWithCookie({
        ...config,
        path: detailUrl.pathname + detailUrl.search,
      });
      if (!detail.success) {
        console.warn(`スクーリング詳細 ${entryId} の取得に失敗しました (HTTP ${detail.data.status})`);
        continue;
      }
      detailCards = parseScheduleCards(detail.data);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`スクーリング詳細 ${entryId}: ${message}`);
      continue;
    }

    if (!detailCards.some(({ schedules }) => schedules.some(({ items }) => items.length > 0))) continue;
    if (store) store.saveSchooling(config.school, entryId, detailCards);
    else cards.push(...detailCards);
  }

  return deduplicateSchooling(store?.readSchooling(config.school, now) ?? cards);
}
