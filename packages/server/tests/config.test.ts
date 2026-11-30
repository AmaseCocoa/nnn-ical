import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readConfig } from "../src/config";

let directory: string;
let configPath: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "nnn-ical-config-"));
  configPath = join(directory, "config.json");
  await writeFile(configPath, JSON.stringify({
    school: "s",
    nextAuthSession: "old-session",
    secret: "old-secret",
  }));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

test.each(["session-from-env", undefined])("環境変数の NLOBBY_SESSION (%s) を設定に反映する", async (session) => {
  vi.stubEnv("NLOBBY_SESSION", session);
  vi.stubEnv("SECRET", "secret-from-env");

  const config = await readConfig(configPath);
  expect(config).toEqual({ school: "s", nextAuthSession: session, secret: "secret-from-env" });
});

test.each([undefined, " \t"])("SECRET が %s の場合は設定エラーになる", async (secret) => {
  vi.stubEnv("SECRET", secret);
  vi.stubEnv("NLOBBY_SESSION", undefined);

  await expect(readConfig(configPath)).rejects.toThrow("SECRET");
});
