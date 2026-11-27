// Trưởng nhóm (Manager): điều phối cả đội, lưu báo cáo, gửi Telegram để bạn duyệt.
// Chạy 1 lượt:   node run.js
// Chạy định kỳ:  node run.js --every 6   (mỗi 6 giờ)
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FETCHERS } from "./sources.js";
import { webScout, analyst, worker } from "./agents.js";
import { SOURCES, LIMITS } from "./config.js";
import { freeAnalyst, freeWorker } from "./free.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(here, "data");
const SEEN_FILE = path.join(DATA, "seen.json");
const DRY = process.argv.includes("--dry"); // chỉ thu thập, không gọi AI
// Miễn phí: khi có --free hoặc chưa có API key -> dùng luật thay cho AI
const FREE = process.argv.includes("--free") || !process.env.ANTHROPIC_API_KEY;
if (FREE) console.log("💸 Chế độ miễn phí: không gọi Claude API");

async function loadSeen() {
  try { return new Set(JSON.parse(await fs.readFile(SEEN_FILE, "utf8"))); } catch { return new Set(); }
}

async function telegram(text) {
  const { BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
  if (!BOT_TOKEN || !TELEGRAM_CHAT_ID) return;
  for (let i = 0; i < text.length; i += 4000) {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: text.slice(i, i + 4000), disable_web_page_preview: true }),
    }).catch((e) => console.error("Telegram:", e.message));
  }
}

async function runOnce() {
  await fs.mkdir(path.join(DATA, "reports"), { recursive: true });
  const seen = await loadSeen();

  // 1) Trinh sát: chạy song song tất cả nguồn
  const jobs = Object.entries(FETCHERS).filter(([k]) => SOURCES[k]);
  if (SOURCES.webScout && !DRY && !FREE) jobs.push(["webScout", webScout]);
  const settled = await Promise.allSettled(jobs.map(([, fn]) => fn()));
  let items = [];
  settled.forEach((r, i) => {
    const name = jobs[i][0];
    if (r.status === "fulfilled") { console.log(`✓ ${name}: ${r.value.length} tin`); items.push(...r.value); }
    else console.warn(`✗ ${name}: ${r.reason.message}`);
  });

  const fresh = [...new Map(items.filter((x) => !seen.has(x.id)).map((x) => [x.id, x])).values()]
    .slice(0, LIMITS.maxItemsToAnalyze);
  console.log(`Tổng ${items.length} tin, ${fresh.length} tin mới`);
  if (DRY) { console.log(fresh.slice(0, 5)); return; }
  if (!fresh.length) return;

  // 2) Phân tích viên chấm điểm
  const verdicts = FREE ? freeAnalyst(fresh) : await analyst(fresh);
  const byId = new Map(fresh.map((x) => [x.id, x]));
  const ranked = verdicts
    .filter((v) => byId.has(v.id) && v.scamRisk !== "high" && v.score >= (FREE ? LIMITS.minScoreFree : LIMITS.minScore))
    .sort((a, b) => b.score - a.score)
    .slice(0, LIMITS.topToDraft);
  console.log(`Phân tích xong: ${ranked.length} việc đạt chuẩn`);

  // 3) Thợ làm viết đề xuất cho từng việc tốt nhất (song song)
  const drafts = await Promise.allSettled(ranked.map(async (v) => (FREE ? freeWorker : worker)(byId.get(v.id), v)));

  // 4) Báo cáo
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  let report = `# Báo cáo đội AI – ${new Date().toLocaleString("vi-VN")}\n\n`;
  let summary = `🤖 Đội AI tìm được ${ranked.length} việc đáng làm (trên ${fresh.length} tin mới):\n\n`;
  ranked.forEach((v, i) => {
    const it = byId.get(v.id);
    const d = drafts[i];
    const line = `${i + 1}. [${v.score}] ${it.title}\n   ${it.source}${v.estUsd ? ` · ~$${v.estUsd}` : ""}${FREE ? "" : ` · ~${v.estHours}h · AI làm: ${v.aiCanDo}`}\n   ${v.reason}\n   ${it.url}`;
    summary += line + "\n\n";
    report += `## ${i + 1}. ${it.title}\n\n- Nguồn: ${it.source} – ${it.url}\n- Điểm: ${v.score} · Rủi ro lừa đảo: ${v.scamRisk}\n` +
      `- Ước tính: ~$${v.estUsd}, ~${v.estHours} giờ · AI tự làm: ${v.aiCanDo}\n- Nhận xét: ${v.reason}\n\n` +
      (d.status === "fulfilled" ? d.value : `_Lỗi khi soạn: ${d.reason.message}_`) + "\n\n---\n\n";
  });
  const file = path.join(DATA, "reports", `${stamp}.md`);
  await fs.writeFile(file, report);
  summary += `📄 Đề xuất chi tiết: ${path.relative(here, file)}\n⚠️ Hãy đọc & tự gửi – đội AI không tự nộp đơn.`;
  console.log(summary);
  await telegram(summary);

  fresh.forEach((x) => seen.add(x.id));
  await fs.writeFile(SEEN_FILE, JSON.stringify([...seen].slice(-5000)));
}

const everyIdx = process.argv.indexOf("--every");
if (everyIdx > -1) {
  const hours = Number(process.argv[everyIdx + 1]) || 6;
  const loop = () => runOnce().catch((e) => console.error("Lỗi lượt chạy:", e));
  await loop();
  setInterval(loop, hours * 3600_000);
} else {
  await runOnce();
}
