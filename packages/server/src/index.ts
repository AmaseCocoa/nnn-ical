import { Hono } from "hono";
import cron from 'node-cron'
import { fetchSchoolingTask } from "./task/get-schooling";
import { readFile } from "node:fs/promises";

const app = new Hono();

await fetchSchoolingTask()

app.get('/nnn-cal.ics', async (ctx) => {
  const secret = ctx.req.param('secret')
  if (secret === 'test') {
    const ics = await readFile('./schooling.ics');
    return ctx.text(ics.toString(), 200)
  }
  return ctx.status(404)
})

cron.schedule('0 3 * * *', fetchSchoolingTask)

