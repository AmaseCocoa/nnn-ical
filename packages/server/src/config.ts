import { readFile } from "node:fs/promises";
import * as v from "valibot";

function nonBlankEnv(name: string) {
  const message = `環境変数 ${name} に空でない文字列を指定してください`;
  return v.pipe(v.string(message), v.check((value) => value.trim().length > 0, message));
}

const configSchema = v.object({
  school: v.picklist(["n", "s", "r"], "config.json の school には n、s、r のいずれかを指定してください"),
  nextAuthSession: v.optional(nonBlankEnv("NLOBBY_SESSION")),
  secret: nonBlankEnv("SECRET"),
}, "config.json に school を指定してください");

export type Config = v.InferOutput<typeof configSchema>;
export type School = Config["school"];

export async function readConfig(path = "./config.json"): Promise<Config> {
  const fileConfig = JSON.parse(await readFile(path, "utf8"));
  const result = v.safeParse(configSchema, {
    ...fileConfig,
    nextAuthSession: process.env.NLOBBY_SESSION,
    secret: process.env.SECRET,
  }, { abortEarly: true });
  if (!result.success) throw new Error(result.issues[0].message);
  return result.output;
}
