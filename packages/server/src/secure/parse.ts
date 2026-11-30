import { JSDOM } from "jsdom";
import { extractScheduleCards, type CardData } from "shared";

export function parseScheduleCards(html: string): CardData[] {
  const { window } = new JSDOM(html);
  try {
    return extractScheduleCards(window.document);
  } finally {
    window.close();
  }
}
