import { expect, test, vi } from "vitest";
import { getEESID } from "../src/nlobby/browser";
import { SchoolingStore } from "../src/store";
import { fetchSchoolingTask } from "../src/task/get-schooling";

vi.mock("../src/nlobby/browser", () => ({ getEESID: vi.fn() }));

test.each([
  { condition: "一覧が認証エラーを返す", expiresAt: null },
  { condition: "有効期限が過ぎている", expiresAt: 0 },
])("$condition 場合はEESIDを更新し、次回はSQLiteの値を使う", async ({ expiresAt }) => {
  using store = new SchoolingStore(":memory:");
  store.saveSession("s", { eesid: "stale", expiresAt });
  const expires = Temporal.Now.zonedDateTimeISO("Asia/Tokyo").add({ hours: 1 });
  vi.mocked(getEESID).mockResolvedValue({ eesid: "renewed", expires });
  const request = vi.fn();
  if (expiresAt === null) request.mockResolvedValueOnce(new Response(null, { status: 403 }));
  request
    .mockResolvedValueOnce(new Response('<main id="main"></main>'))
    .mockResolvedValueOnce(new Response('<main id="main"></main>'));
  vi.stubGlobal("fetch", request);

  try {
    const ics = await fetchSchoolingTask({ school: "s", nextAuthSession: "test-token" }, store);
    await fetchSchoolingTask({ school: "s" }, store);

    expect(ics).toContain("BEGIN:VCALENDAR");
    const expectedCookies = ["EESID=renewed", "EESID=renewed"];
    if (expiresAt === null) expectedCookies.unshift("EESID=stale");
    expect(request.mock.calls.map(([, options]) => options.headers.Cookie)).toEqual(expectedCookies);
    expect(store.readSession("s")).toEqual({ eesid: "renewed", expiresAt: expires.epochMilliseconds });
  } finally {
    vi.unstubAllGlobals();
  }
});
