import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { readFile, rename, writeFile } from "node:fs/promises";
import cron from "node-cron";
import { readConfig } from "./config";
import { SchoolingStore } from "./store";
import { fetchSchoolingTask } from "./task/get-schooling";

const app = new Hono();
const config = await readConfig();
const store = new SchoolingStore("./state.sqlite");
const calendarPath = "./schooling.ics";

async function refreshCalendar() {
  try {
    const ics = await fetchSchoolingTask(config, store);
    const temporaryPath = `${calendarPath}.${process.pid}.tmp`;
    await writeFile(temporaryPath, ics, { mode: 0o600 });
    await rename(temporaryPath, calendarPath);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`カレンダーの更新に失敗しました。 ${message}`);
  }
}

await refreshCalendar();

app.get("/nnn-cal.ics", async (ctx) => {
  const secret = ctx.req.query("s");
  if (secret === config.secret) {
    try {
      const ics = await readFile(calendarPath, "utf8");
      return ctx.text(ics, 200, { "Content-Type": "text/calendar; charset=utf-8" });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  return ctx.notFound();
});

cron.schedule("0 3 * * *", refreshCalendar, { noOverlap: true });

serve({
  fetch: app.fetch,
  port: 8787,
});
