// Các thành viên AI trong đội: Thợ săn web, Phân tích viên, Thợ làm.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { MODEL, PROFILE } from "./config.js";

const client = new Anthropic();
// Nếu model chính từ chối, API tự chạy lại trên model dự phòng phù hợp.
const BASE = { model: MODEL, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" };
const profileText = JSON.stringify(PROFILE, null, 2);

function textOf(msg) {
  return msg.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
}
function checkStop(msg, who) {
  if (msg.stop_reason === "refusal") throw new Error(`${who}: bị từ chối (${msg.stop_details?.category})`);
  if (msg.stop_reason === "max_tokens") console.warn(`${who}: chạm giới hạn max_tokens`);
}

// ---------- 1. Thợ săn web: tự tìm thêm việc ở các kênh không có API ----------
const OppSchema = z.object({
  items: z.array(z.object({
    title: z.string(), url: z.string(), source: z.string(), pay: z.string(), text: z.string(),
  })),
});

export async function webScout() {
  const messages = [{
    role: "user",
    content: `Bạn là trinh sát tìm việc freelance/remote. Hồ sơ người dùng:\n${profileText}\n\n` +
      `Tìm 10-15 tin tuyển dụng / dự án / bounty CÒN MỞ, đăng trong 7 ngày gần đây, phù hợp hồ sơ. ` +
      `Tìm ở nhiều kênh khác nhau (sàn freelance Việt Nam và quốc tế, diễn đàn, cộng đồng Telegram/Discord công khai, ` +
      `chương trình bounty). Chỉ liệt kê tin có link trực tiếp tới bài đăng. Bỏ qua tin có dấu hiệu lừa đảo ` +
      `(đòi đặt cọc, trả qua crypto lạ, "việc nhẹ lương cao"). Với mỗi tin: tiêu đề, link, kênh, mức trả, mô tả ngắn.`,
  }];
  let msg;
  for (let i = 0; i < 4; i++) {
    msg = await client.beta.messages.create({
      ...BASE, max_tokens: 16000, output_config: { effort: "medium" },
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 12 }],
      messages,
    });
    if (msg.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: msg.content }); // tiếp tục lượt bị tạm dừng
  }
  checkStop(msg, "Thợ săn web");

  // Chuyển kết quả tự do sang dạng có cấu trúc
  const parsed = await client.beta.messages.parse({
    ...BASE, max_tokens: 16000, output_config: { effort: "low", format: betaZodOutputFormat(OppSchema) },
    messages: [{ role: "user", content: `Trích xuất danh sách tin tuyển dụng từ văn bản sau:\n\n${textOf(msg)}` }],
  });
  checkStop(parsed, "Trích xuất");
  return (parsed.parsed_output?.items || []).map((x) => ({ ...x, id: `web:${x.url}`, postedAt: "" }));
}

// ---------- 2. Phân tích viên: chấm điểm, lọc lừa đảo ----------
const ScoreSchema = z.object({
  results: z.array(z.object({
    id: z.string(),
    score: z.number().describe("0-100: mức phù hợp + đáng làm"),
    scamRisk: z.enum(["low", "medium", "high"]),
    estHours: z.number(),
    estUsd: z.number().describe("ước tính thu nhập USD, 0 nếu không rõ"),
    aiCanDo: z.enum(["full", "partial", "no"]).describe("AI có thể tự làm phần lớn công việc không"),
    reason: z.string().describe("1-2 câu tiếng Việt"),
  })),
});

export async function analyst(items) {
  const list = items.map((x) => ({ id: x.id, source: x.source, title: x.title, pay: x.pay, text: x.text }));
  const res = await client.beta.messages.parse({
    ...BASE, max_tokens: 32000, output_config: { effort: "medium", format: betaZodOutputFormat(ScoreSchema) },
    system: "Bạn là phân tích viên thận trọng. Đánh giá thực tế, không thổi phồng thu nhập. " +
      "Việc nào yêu cầu nộp tiền trước, thông tin mơ hồ, hoặc hứa lợi nhuận cao bất thường → scamRisk=high, score thấp.",
    messages: [{
      role: "user",
      content: `Hồ sơ người dùng:\n${profileText}\n\nChấm điểm từng cơ hội (giữ nguyên id):\n${JSON.stringify(list)}`,
    }],
  });
  checkStop(res, "Phân tích viên");
  return res.parsed_output?.results || [];
}

// ---------- 3. Thợ làm: viết đề xuất + kế hoạch + bản nháp sản phẩm ----------
export async function worker(item, verdict) {
  const stream = client.beta.messages.stream({
    ...BASE, max_tokens: 64000, output_config: { effort: "high" },
    system: "Bạn là freelancer giỏi. Viết ngắn gọn, cụ thể, trung thực về năng lực – không bịa kinh nghiệm hay portfolio.",
    messages: [{
      role: "user",
      content: `Hồ sơ người dùng:\n${profileText}\n\nCơ hội:\n${JSON.stringify(item)}\n\nĐánh giá:\n${JSON.stringify(verdict)}\n\n` +
        `Hãy tạo (Markdown):\n` +
        `1. **Đề xuất ứng tuyển** viết bằng ngôn ngữ của bài đăng, ≤200 từ, sẵn sàng để người dùng gửi.\n` +
        `2. **Kế hoạch thực hiện** từng bước + thời gian ước tính.\n` +
        `3. **Bản nháp đầu tiên** của sản phẩm nếu làm được ngay (code khung, bài viết, bản dịch mẫu…).\n` +
        `4. **Rủi ro & câu hỏi cần hỏi khách** trước khi nhận việc.`,
    }],
  });
  const msg = await stream.finalMessage();
  checkStop(msg, "Thợ làm");
  return textOf(msg);
}
