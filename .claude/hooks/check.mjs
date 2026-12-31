// Claude 每次準備結束回覆時執行：檢查失敗就要求 Claude 先修正。
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const run = (command) => {
  const r = spawnSync(command, { cwd: root, shell: true, encoding: "utf8" });
  return { ok: r.status === 0, output: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() };
};
const tell = (systemMessage) => {
  console.log(JSON.stringify({ systemMessage }));
  process.exit(0);
};

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  // 手動執行時沒有輸入。
}

// 雲端環境每次都是全新的，第一次執行時先安裝工具。
const tools = ["eslint", "html-validate", "eslint-plugin-html", "globals", "@eslint/js"];
if (!tools.every((t) => existsSync(join(root, "node_modules", t)))) {
  const install = run("npm ci --ignore-scripts --no-audit --no-fund");
  if (!install.ok) tell(`自動檢查未執行：工具安裝失敗。\n${install.output.slice(-500)}`);
}

const results = [run("npm run --silent lint:js"), run("npm run --silent lint:html")];
if (results.every((r) => r.ok)) process.exit(0);

const report = results.filter((r) => !r.ok).map((r) => r.output).join("\n\n");
// 已要求修正過一次仍未通過：改為通知使用者，避免無限循環。
if (input.stop_hook_active) tell(`自動檢查仍未通過：\n${report.slice(0, 3000)}`);
console.error(`自動檢查未通過，請先修正：\n${report.slice(0, 8000)}`);
process.exit(2);
