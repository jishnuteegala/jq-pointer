// Internal keeper for drive.mjs - do not run directly.
// Launches system Edge headless with a temp profile and CDP on the given port,
// navigates to the URL, then stays alive until killed so drive.mjs commands
// can connect over CDP.

import { createRequire } from "node:module";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const require = createRequire(resolve(process.cwd(), "package.json"));
const { chromium } = require("playwright-core");

const [url, port, controlFile] = process.argv.slice(2);
const profile = mkdtempSync(join(tmpdir(), "pw-jqp-profile-"));

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: [`--remote-debugging-port=${port}`, "--remote-debugging-address=127.0.0.1"],
});

let closing = false;
const closeAndExit = async () => {
  if (closing) return;
  closing = true;
  await browser.close().catch(() => {});
  process.exit(0);
};
process.on("SIGTERM", () => void closeAndExit());
if (controlFile !== undefined) {
  setInterval(() => {
    if (existsSync(controlFile)) void closeAndExit();
  }, 100);
}

const page = await browser.newPage();
await page.goto(url, { waitUntil: "domcontentloaded" });
writeFileSync(join(profile, "keeper-alive"), String(process.pid));
await new Promise(() => {});
