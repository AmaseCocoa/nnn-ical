import type { Config } from "../config";
import { getEESID } from "../nlobby/browser";
import { deduplicateSchooling, fetchSchoolingData, SchoolingRequestError } from "../secure/scraper";
import type { SchoolingStore } from "../store";
import { toIcs } from "shared";

type SchoolingConfig = Pick<Config, "school" | "nextAuthSession">;

async function renewSession(config: SchoolingConfig, store: SchoolingStore): Promise<string> {
  if (!config.nextAuthSession) {
    throw new Error("EESID を取得するには環境変数 NLOBBY_SESSION が必要です");
  }

  const { eesid, expires } = await getEESID({
    school: config.school,
    nextAuthSession: config.nextAuthSession,
  });
  const expiresAt = expires?.epochMilliseconds ?? null;
  if (!eesid || (expiresAt !== null && expiresAt <= Date.now())) {
    throw new Error("有効な EESID を取得できませんでした");
  }

  store.saveSession(config.school, { eesid, expiresAt });
  return eesid;
}

export async function fetchSchoolingTask(config: SchoolingConfig, store: SchoolingStore): Promise<string> {
  const now = new Date();
  const cached = store.readSession(config.school);
  try {
    if (cached && (cached.expiresAt === null || cached.expiresAt > now.getTime())) {
      try {
        return await toIcs(await fetchSchoolingData({ school: config.school, eesid: cached.eesid }, store, now));
      } catch (error) {
        if (!(error instanceof SchoolingRequestError) || !error.authenticationFailed) throw error;
      }
    }

    const eesid = await renewSession(config, store);
    return await toIcs(await fetchSchoolingData({ school: config.school, eesid }, store, now));
  } catch (error) {
    const cachedCards = store.readSchooling(config.school, now);
    if (!cachedCards) throw error;
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`スクーリングの更新に失敗しました。保存済みの時間割を使用します。 ${message}`);
    return toIcs(await deduplicateSchooling(cachedCards));
  }
}
