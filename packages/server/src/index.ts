import { Hono } from "hono";
import { serve } from "@hono/node-server";
import cron from "node-cron";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { readConfig } from "./config";
import { SchoolingStore } from "./store";
import { fetchSchoolingTask } from "./task/get-schooling";

const app = new Hono();
const config = await readConfig();
const dataDir = resolve(process.env.DATA_DIR ?? ".");
mkdirSync(dataDir, { recursive: true });
const store = new SchoolingStore(resolve(dataDir, "state.sqlite"));

async function refreshCalendar() {
  try {
    const ics = await fetchSchoolingTask(config, store);
    store.saveCalendar(config.school, ics);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`カレンダーの更新に失敗しました。 ${message}`);
  }
}

await refreshCalendar();

app.get("/nnn-ical.ics", (ctx) => {
  if (ctx.req.query("s") !== config.secret) return ctx.notFound();

  const ics = store.readCalendar(config.school);
  if (ics === undefined) return ctx.notFound();
  return ctx.text(ics, 200, {
    "Content-Type": "text/calendar; charset=utf-8",
    "Cache-Control": "private, max-age=600",
  });
});

cron.schedule("0 3 * * *", refreshCalendar, { noOverlap: true });

serve({
  fetch: app.fetch,
  port: Number(process.env.PORT ?? 8787),
});
