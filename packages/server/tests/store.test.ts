import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { SchoolingStore } from "../src/store";

test("学校ごとに最後に保存したICSをデータベースの再オープン後も読み出せる", () => {
  const directory = mkdtempSync(join(tmpdir(), "nnn-ical-calendar-"));
  const path = join(directory, "state.sqlite");

  try {
    {
      using store = new SchoolingStore(path);
      expect(store.readCalendar("s")).toBeUndefined();
      store.saveCalendar("s", "BEGIN:VCALENDAR\r\nX-WR-CALNAME:旧\r\nEND:VCALENDAR\r\n");
      store.saveCalendar("n", "BEGIN:VCALENDAR\r\nX-WR-CALNAME:N高\r\nEND:VCALENDAR\r\n");
      store.saveCalendar("s", "BEGIN:VCALENDAR\r\nX-WR-CALNAME:S高\r\nEND:VCALENDAR\r\n");
    }

    using store = new SchoolingStore(path);
    expect(store.readCalendar("s")).toBe("BEGIN:VCALENDAR\r\nX-WR-CALNAME:S高\r\nEND:VCALENDAR\r\n");
    expect(store.readCalendar("n")).toBe("BEGIN:VCALENDAR\r\nX-WR-CALNAME:N高\r\nEND:VCALENDAR\r\n");
    expect(store.readCalendar("r")).toBeUndefined();
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
});
