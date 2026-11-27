// Chế độ miễn phí: thay Phân tích viên & Thợ làm bằng luật đơn giản, không gọi API trả phí.
import { PROFILE } from "./config.js";

// Từ khoá cho từng kỹ năng trong PROFILE (thêm/bớt tuỳ ý)
const KEYWORDS = {
  "JavaScript/Node.js": ["javascript", "node", "nodejs", "typescript", "react", "vue", "next.js", "express"],
  "HTML5 game": ["html5", "game", "phaser", "canvas", "pixi", "unity webgl"],
  "Telegram bot & Mini App": ["telegram", "mini app", "tma", "grammy", "telegraf"],
  "Telegram Stars payments": ["stars", "payment", "stripe", "checkout"],
  "web scraping": ["scrap", "crawl", "puppeteer", "playwright", "selenium", "data extraction"],
  "automation scripts": ["automation", "automate", " script", "zapier", "n8n", "cron"],
  "viết nội dung tiếng Việt/Anh": ["content", "copywrit", "blog", "article", "viết bài", "seo"],
  "dịch Việt-Anh": ["translat", "vietnamese", "dịch", "tiếng việt"],
};
const SCAM = ["deposit", "đặt cọc", "phí đăng ký", "registration fee", "guaranteed income", "việc nhẹ lương cao",
  "telegram only", "whatsapp only", "crypto investment", "send money", "chuyển khoản trước"];
const SENIOR = ["senior", "staff", "principal", "lead", "10+ years", "8+ years"];

export function freeAnalyst(items) {
  return items.map((it) => {
    const t = `${it.title} ${it.text}`.toLowerCase();
    const matched = PROFILE.skills.filter((s) => (KEYWORDS[s] || [s.toLowerCase()]).some((k) => t.includes(k)));
    const scamHits = SCAM.filter((k) => t.includes(k));
    let score = Math.min(100, matched.length * 25);
    if (it.pay) score += 10;
    if (it.source === "GitHub bounty" || /freelance|contract|part[- ]time|bounty|\[hiring\]/.test(t)) score += 15;
    if (SENIOR.some((k) => t.includes(k))) score -= 20;
    if (scamHits.length) score -= 50;
    const usd = Number((it.pay.match(/\d[\d,]*/)?.[0] || "0").replace(/,/g, ""));
    return {
      id: it.id, score: Math.max(0, Math.min(100, score)),
      scamRisk: scamHits.length ? "high" : "low", estHours: 0, estUsd: usd < 100000 ? usd : 0,
      aiCanDo: "partial",
      reason: matched.length ? `Khớp kỹ năng: ${matched.join(", ")}` : "Ít khớp kỹ năng",
      matched,
    };
  });
}

export function freeWorker(item, v) {
  const vi = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệịỉĩọỏốồổỗộớờởỡợụủũứừửữựỳỷỹ]/i.test(item.text + item.title);
  const skills = (v.matched || []).join(", ") || PROFILE.skills.slice(0, 3).join(", ");
  const proposal = vi
    ? `Chào anh/chị,\n\nEm đã đọc tin "${item.title}". Em có kinh nghiệm thực tế về ${skills} và có thể bắt đầu ngay.\n\n` +
      `Hướng làm dự kiến: (1) xác nhận yêu cầu chi tiết, (2) gửi bản demo đầu tiên trong 1-2 ngày, (3) chỉnh sửa theo góp ý đến khi hoàn thiện.\n\n` +
      `Anh/chị cho em hỏi thêm: thời hạn, ngân sách và tiêu chí nghiệm thu là gì ạ?\n\nCảm ơn anh/chị!`
    : `Hi,\n\nI read your post "${item.title}". I have hands-on experience with ${skills} and can start right away.\n\n` +
      `My plan: (1) confirm the exact requirements, (2) deliver a first working version within 1-2 days, (3) iterate on your feedback until done.\n\n` +
      `Could you share the deadline, budget and acceptance criteria?\n\nThanks!`;
  return `### Đề xuất (mẫu – hãy sửa cho cụ thể trước khi gửi)\n\n${proposal}\n\n` +
    `### Việc cần làm\n- Đọc kỹ bài gốc: ${item.url}\n- Thêm 1-2 ví dụ thật từ dự án của bạn (vd: game Ghép Trái Cây + bot Telegram Stars)\n` +
    `- Kiểm tra người đăng: tài khoản lâu năm? có đánh giá? không đòi tiền trước?`;
}
