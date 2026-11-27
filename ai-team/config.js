// Cấu hình đội AI – chỉnh phần PROFILE cho đúng kỹ năng của bạn.
export const MODEL = process.env.AI_MODEL || "claude-opus-5-5";

// Hồ sơ của bạn: Analyst chấm điểm việc dựa trên hồ sơ này.
export const PROFILE = {
  skills: [
    "JavaScript/Node.js", "HTML5 game", "Telegram bot & Mini App", "Telegram Stars payments",
    "web scraping", "automation scripts", "viết nội dung tiếng Việt/Anh", "dịch Việt-Anh",
  ],
  languages: ["vi", "en"],
  minUsdPerHour: 10,           // bỏ qua việc trả thấp hơn mức này (ước lượng)
  maxHoursPerJob: 40,          // bỏ qua dự án quá lớn
  remoteOnly: true,
};

// Bật/tắt từng nguồn
export const SOURCES = {
  remoteok: true,
  remotive: true,
  hnHiring: true,
  githubBounties: true,
  redditForHire: true,
  webScout: true,               // Agent tự tìm thêm bằng web search (tốn token hơn)
};

export const LIMITS = {
  maxItemsToAnalyze: 60,        // số cơ hội gửi cho Analyst mỗi lượt
  topToDraft: 5,                // số việc tốt nhất để Worker viết đề xuất
  minScore: 65,                 // điểm tối thiểu (0-100) để Worker xử lý (chế độ AI)
  minScoreFree: 40,             // điểm tối thiểu ở chế độ miễn phí
};
