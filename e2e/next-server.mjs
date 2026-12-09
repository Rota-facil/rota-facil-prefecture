import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { resolve } from "node:path";

const real = process.argv.includes("--real");
const output = resolve("coverage/e2e/server");
if (!real) rmSync(output, { recursive: true, force: true });

const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: "1",
  ROTA_E2E: "1",
  NEXT_PUBLIC_WEB_BASE_URL: real
    ? process.env.E2E_API_URL
    : "https://api.example.test",
  NEXT_FONT_GOOGLE_MOCKED_RESPONSES: resolve("e2e/google-fonts.cjs"),
};
delete env.NODE_V8_COVERAGE;
delete env.E2E_LOGIN_EMAIL;
delete env.E2E_LOGIN_PASSWORD;
delete env.E2E_PREFECTURE_ID;

function run(args, extraEnv) {
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", ...args],
    {
      env: { ...env, ...extraEnv },
      stdio: "inherit",
    },
  );
  const stop = () => child.kill("SIGTERM");
  process.once("SIGTERM", stop);
  return new Promise((resolveExit, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => {
      process.off("SIGTERM", stop);
      resolveExit(code ?? 1);
    });
  });
}

const build = await run(["build", "--webpack"]);
process.exitCode =
  build ||
  (await run(
    ["start", "--hostname", "127.0.0.1", "--port", "3101"],
    real ? {} : { NODE_V8_COVERAGE: output },
  ));
