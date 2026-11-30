import { closeSync, openSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { CardData } from "shared";
import type { School } from "./config";

type Session = {
  eesid: string;
  expiresAt: number | null;
};

const dateFields = new Set(["start", "end", "date", "startAt", "endAt"]);

export class SchoolingStore {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") closeSync(openSync(path, "a", 0o600));
    this.db = new DatabaseSync(path, { timeout: 5000 });
    try {
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS secure_session (
          school TEXT PRIMARY KEY,
          eesid TEXT NOT NULL,
          expires_at INTEGER
        ) STRICT;
        CREATE TABLE IF NOT EXISTS schooling_detail (
          school TEXT NOT NULL,
          entry_id TEXT NOT NULL,
          cards TEXT NOT NULL,
          PRIMARY KEY (school, entry_id)
        ) STRICT;
        CREATE TABLE IF NOT EXISTS schooling_calendar (
          school TEXT PRIMARY KEY,
          ics TEXT NOT NULL
        ) STRICT;
      `);
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  [Symbol.dispose]() {
    this.db.close();
  }

  readSession(school: School): Session | undefined {
    return this.db.prepare(`
      SELECT eesid, expires_at AS expiresAt FROM secure_session WHERE school = ?
    `).get(school) as Session | undefined;
  }

  saveSession(school: School, session: Session) {
    this.db.prepare(`
      INSERT INTO secure_session (school, eesid, expires_at) VALUES (?, ?, ?)
      ON CONFLICT (school) DO UPDATE SET eesid = excluded.eesid, expires_at = excluded.expires_at
    `).run(school, session.eesid, session.expiresAt);
  }

  readCalendar(school: School): string | undefined {
    const row = this.db.prepare(`
      SELECT ics FROM schooling_calendar WHERE school = ?
    `).get(school) as { ics: string } | undefined;
    return row?.ics;
  }

  saveCalendar(school: School, ics: string) {
    this.db.prepare(`
      INSERT INTO schooling_calendar (school, ics) VALUES (?, ?)
      ON CONFLICT (school) DO UPDATE SET ics = excluded.ics
    `).run(school, ics);
  }

  hasSchooling(school: School, entryId: string): boolean {
    return this.db.prepare(`
      SELECT 1 FROM schooling_detail WHERE school = ? AND entry_id = ?
    `).get(school, entryId) !== undefined;
  }

  saveSchooling(school: School, entryId: string, cards: CardData[]) {
    this.db.prepare(`
      INSERT INTO schooling_detail (school, entry_id, cards) VALUES (?, ?, ?)
      ON CONFLICT (school, entry_id) DO NOTHING
    `).run(school, entryId, JSON.stringify(cards));
  }

  readSchooling(school: School, now: Date): CardData[] | undefined {
    const cutoff = Temporal.Instant.fromEpochMilliseconds(now.getTime())
      .toZonedDateTimeISO("Asia/Tokyo").toPlainDate().subtract({ years: 1 });
    const rows = this.db.prepare(`
      SELECT entry_id, cards FROM schooling_detail WHERE school = ? ORDER BY rowid
    `).all(school) as { entry_id: string; cards: string }[];
    if (rows.length === 0) return undefined;

    const update = this.db.prepare(`
      UPDATE schooling_detail SET cards = ? WHERE school = ? AND entry_id = ? AND cards = ?
    `);

    return rows.flatMap(({ entry_id, cards }) => {
      const parsed: CardData[] = JSON.parse(cards, (key, value: unknown) =>
        dateFields.has(key) && typeof value === "string" ? new Date(value) : value,
      );
      const retained = parsed.map((card) => ({
        ...card,
        schedules: card.schedules.filter(({ month, day, items }) =>
          items.length > 0 && Temporal.PlainDate.compare({ year: card.year, month, day }, cutoff) >= 0,
        ),
      })).filter(({ schedules }) => schedules.length > 0);

      // Keep an empty row as the success marker after its last lesson expires.
      const serialized = JSON.stringify(retained);
      if (serialized !== cards) update.run(serialized, school, entry_id, cards);
      return retained;
    });
  }
}
