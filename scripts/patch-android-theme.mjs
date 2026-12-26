/**
 * 安卓主题补丁（在 tauri android init 之后、编译之前执行）。
 * 由 tauri.conf.json 的 beforeBuildCommand 调用，因此在 CI 里无需改 workflow。
 * 文件不存在（桌面构建 / 还没 init）时静默跳过。
 *
 * 改什么：
 *   windowBackground            黑  —— WebView 首帧、底部安全区不再露白
 *   statusBarColor / navigationBarColor 黑
 *   windowLightStatusBar / windowLightNavigationBar false
 *   enforceNavigationBarContrast / enforceStatusBarContrast false
 *     —— Android 10+ 手势条默认加的半透明灰底，手机底部那条「白线」多数来自这里
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const TARGET = "src-tauri/gen/android/app/src/main/res/values/themes.xml";
const ITEMS = {
  "android:windowBackground": "#FF000000",
  "android:statusBarColor": "#FF000000",
  "android:navigationBarColor": "#FF000000",
  "android:windowLightStatusBar": "false",
  "android:windowLightNavigationBar": "false",
  "android:enforceNavigationBarContrast": "false",
  "android:enforceStatusBarContrast": "false",
};

if (!existsSync(TARGET)) {
  console.log("[theme] 跳过：没有 gen/android（桌面构建或未 init）");
  process.exit(0);
}

let text = readFileSync(TARGET, "utf8");
const blocks = [...text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)];
if (!blocks.length) {
  console.log("[theme] 跳过：themes.xml 没有 <style> 块");
  process.exit(0);
}

const picked = blocks.find((b) => /name="[^"]*[Tt]heme/.test(b[0])) ?? blocks[0];
let body = picked[1];
const added = [];

for (const [key, value] of Object.entries(ITEMS)) {
  const line = `        <item name="${key}">${value}</item>`;
  const re = new RegExp(`<item\\s+name="${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"\\s*>[^<]*<\\/item>`);
  if (re.test(body)) body = body.replace(re, line.trim());
  else added.push(line);
}

if (added.length) body = `${body.trimEnd()}\n${added.join("\n")}\n    `;

const head = picked[0].slice(0, picked[0].indexOf(">") + 1);
const rebuilt = head + body + "</style>";
text = text.slice(0, picked.index) + rebuilt + text.slice(picked.index + picked[0].length);
writeFileSync(TARGET, text, "utf8");
console.log(`[theme] 已写入黑底/黑系统栏：${TARGET}`);
