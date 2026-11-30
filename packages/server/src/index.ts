import { Hono } from "hono";
import { serve } from "@hono/node-server";

import cron from "node-cron";
import { fetchSchoolingTask } from "./task/get-schooling";
import { readFile } from "node:fs/promises";

const app = new Hono();

await fetchSchoolingTask();

app.get("/nnn-cal.ics", async (ctx) => {
  const secret = ctx.req.query("s");
  if (secret === "test") {
    const ics = await readFile("./schooling.ics");
    return ctx.text(ics.toString(), 200, {
      "Content-Type": "text/calendar; charset=utf-8",
    });
  }
  return ctx.notFound();
});

cron.schedule("0 3 * * *", fetchSchoolingTask);

serve({
  fetch: app.fetch,
  port: 8787,
});
