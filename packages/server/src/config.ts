import { readFile } from "node:fs/promises";

export type School = "n" | "s" | "r";

export type Config = {
  school: School;
  nextAuthSession?: string;
};

export async function readConfig(path = "./config.json"): Promise<Config> {
  const config: unknown = JSON.parse(await readFile(path, "utf8"));
  if (typeof config !== "object" || config === null || !("school" in config)) {
    throw new Error("config.json に school を指定してください");
  }

  const { school } = config;
  if (school !== "n" && school !== "s" && school !== "r") {
    throw new Error("config.json の school には n、s、r のいずれかを指定してください");
  }

  const nextAuthSession = "nextAuthSession" in config ? config.nextAuthSession : undefined;
  if (nextAuthSession !== undefined && (typeof nextAuthSession !== "string" || !nextAuthSession.trim())) {
    throw new Error("config.json の nextAuthSession には空でない文字列を指定してください");
  }

  return { school, nextAuthSession };
}
