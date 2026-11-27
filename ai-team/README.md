# 🤖 Đội AI săn việc

Một "đội" 4 thành viên chạy theo lịch, tìm việc từ nhiều kênh, chấm điểm, rồi soạn sẵn đề xuất + bản nháp sản phẩm để **bạn duyệt và tự gửi**.

| Vai trò | File | Việc làm |
|---|---|---|
| Trinh sát | `sources.js` | Lấy tin từ RemoteOK, Remotive, HN "Who is hiring", GitHub bounty, r/forhire |
| Thợ săn web | `agents.js › webScout` | Claude dùng web search tìm thêm ở kênh không có API (sàn VN, cộng đồng…) |
| Phân tích viên | `agents.js › analyst` | Chấm điểm 0-100 theo hồ sơ của bạn, ước tính giờ/tiền, lọc tin lừa đảo |
| Thợ làm | `agents.js › worker` | Viết đề xuất ứng tuyển, kế hoạch, bản nháp đầu tiên, câu hỏi cho khách |
| Trưởng nhóm | `run.js` | Điều phối, bỏ tin trùng, lưu báo cáo `data/reports/*.md`, gửi tóm tắt qua Telegram |

## Cài đặt
```bash
cd ai-team
npm install
# Sửa PROFILE trong config.js cho đúng kỹ năng của bạn
export ANTHROPIC_API_KEY=...        # bắt buộc
export BOT_TOKEN=...                # tuỳ chọn: bot Telegram (dùng lại bot game cũng được)
export TELEGRAM_CHAT_ID=...         # tuỳ chọn: chat id của bạn (nhắn @userinfobot để lấy)
npm run dry    # chỉ thu thập tin, không tốn tiền AI
npm run once   # chạy 1 lượt đầy đủ
npm start      # chạy liên tục, mỗi 6 giờ
```
Hoặc để GitHub tự chạy: thêm secrets `ANTHROPIC_API_KEY`, `BOT_TOKEN`, `TELEGRAM_CHAT_ID` vào repo — workflow `.github/workflows/ai-team.yml` chạy mỗi 6 giờ, báo cáo nằm ở mục Artifacts.

## Vì sao không tự động nộp đơn / nhận tiền?
- Upwork, Fiverr, Freelancer… **cấm bot tự gửi đề xuất** → dễ bị khoá tài khoản vĩnh viễn.
- Khách trả tiền cho người chịu trách nhiệm; bạn cần đọc yêu cầu, xác nhận và kiểm tra sản phẩm trước khi giao.
- AI vẫn làm phần nặng nhất (tìm, lọc, viết, làm bản nháp) — bạn chỉ mất vài phút mỗi việc.

## Chi phí
Mỗi lượt khoảng 5-8 lần gọi Claude (Opus 5.5 mặc định). Muốn rẻ hơn: đặt `AI_MODEL=claude-sonnet-5-5`, tắt `webScout`, hoặc giảm `topToDraft` trong `config.js`.

## 💸 Chế độ miễn phí (không cần nạp tiền API)
```bash
npm run free
```
Không có `ANTHROPIC_API_KEY` thì đội tự chuyển sang chế độ này: vẫn thu thập từ mọi nguồn, chấm điểm theo từ khoá trong `free.js`, lọc tin lừa đảo, dùng mẫu đề xuất có sẵn (bạn tự sửa trước khi gửi) và gửi Telegram. Chạy trên GitHub Actions cũng miễn phí (repo công khai, hoặc trong hạn mức miễn phí của repo riêng tư). Khi nạp lại tiền API, đặt `ANTHROPIC_API_KEY` là đội tự dùng lại AI.
