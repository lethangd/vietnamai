# Market Radar trên máy chủ

Phương án lưu để tham khảo. Cấu hình hiện tại dùng [bộ quét Windows và tệp CMD](MARKET_RADAR_WORKER.md). Chỉ dùng các bước dưới đây nếu chủ shop chuyển lại sang bộ quét máy chủ và đặt `MARKET_RADAR_MODE=hosted` trên Vercel.

VietNamAI tiếp tục chạy trên Vercel. Một dịch vụ Python trên VPS xử lý đăng nhập QR và các lượt quét do người dùng yêu cầu. Trình duyệt chỉ gọi VietNamAI. VietNamAI xác thực người dùng rồi gọi bộ quét qua HTTPS. Bộ quét lưu phiên Telegram riêng theo từng tài khoản VietNamAI trên ổ đĩa của VPS.

## Chuẩn bị một lần cho chủ shop

1. Chuẩn bị VPS Linux có Docker Engine và Docker Compose. Trỏ tên miền phụ như `radar.example.com` về IP của VPS. Cho phép HTTPS và HTTP ở cổng 443 và 80 để Caddy cấp chứng chỉ. [Điều kiện dùng HTTPS tự động của Caddy](https://caddyserver.com/docs/automatic-https#overview)
2. Chép và giải nén gói **May-Chu-Market-Radar.zip** trên VPS. Mở terminal trong thư mục `crawl-ai-tele`. Tạo file cấu hình:

   ```sh
   cp hosted/.env.example hosted/.env
   chmod 600 hosted/.env
   ```

3. Mở `hosted/.env` và điền năm dòng:

   | Biến | Giá trị |
   | --- | --- |
   | `RADAR_HOST` | Tên miền phụ, ví dụ `radar.example.com` |
   | `TELEGRAM_API_ID` | `api_id` của ứng dụng Telegram do shop quản lý |
   | `TELEGRAM_API_HASH` | `api_hash` của cùng ứng dụng |
   | `HOSTED_RADAR_TOKEN` | Mã kết nối riêng giữa VietNamAI và VPS, tạo bằng `openssl rand -hex 32` |
   | `RADAR_SESSION_KEY` | Khóa lưu phiên trên VPS, tạo bằng `openssl rand -base64 32 \| tr '+/' '-_'` |

   Nếu bạn chưa có thông tin ứng dụng Telegram, mở **API development tools**. Các tài khoản người dùng dùng chung thông tin ứng dụng này. Mỗi người cấp quyền cho tài khoản Telegram của mình bằng QR. [Tạo ứng dụng Telegram](https://core.telegram.org/api/obtaining_api_id)

4. Chạy dịch vụ. Đợi Caddy cấp chứng chỉ, sau đó truy cập địa chỉ `/healthz` để thấy `{"ok":true}`.

   ```sh
   docker compose --env-file hosted/.env -f hosted/compose.yaml up -d --build
   docker compose --env-file hosted/.env -f hosted/compose.yaml ps
   curl https://radar.example.com/healthz
   ```

5. Đưa thay đổi VietNamAI lên Vercel. Trong **Settings → Environment Variables**, đặt `HOSTED_RADAR_URL` bằng `https://radar.example.com` và `HOSTED_RADAR_TOKEN` bằng đúng mã ở VPS. Redeploy môi trường tương ứng. Giữ `RADAR_SESSION_KEY`, `TELEGRAM_API_ID` và `TELEGRAM_API_HASH` trên VPS. [Biến môi trường trên Vercel](https://vercel.com/docs/environment-variables)
6. Vào **Admin → Market Radar**. Khi hiện **Thêm tài khoản Telegram**, người dùng có thể liên kết bằng QR. Họ dùng tài khoản quản trị VietNamAI được shop cấp, rồi chọn nhóm và mặt hàng như trước. Chế độ máy chủ dùng kho phiên riêng và không cần chạy thêm SQL Market Radar.

## Vận hành

- Chạy một bản dịch vụ Python cho bộ quét. Các lượt quét và mã QR đang xử lý nằm trong bộ nhớ. Nếu cập nhật hoặc khởi động lại dịch vụ, người dùng có thể bắt đầu lượt mới. Các phiên đã kết nối được giữ trong volume `radar_sessions`.
- Sao lưu volume `radar_sessions` và giữ bản sao `RADAR_SESSION_KEY` riêng. Phiên được mã hóa trên volume và được mở bằng khóa này. Khi khôi phục, dùng đúng cặp dữ liệu và khóa.
- Người dùng có thể bấm **Ngắt kết nối** trong Market Radar hoặc thu hồi phiên mang tên **VietNamAI Market Radar** trong **Telegram → Cài đặt → Thiết bị**.
- Khi `/healthz` truy cập được nhưng VietNamAI báo lỗi xác thực máy quét, đối chiếu `HOSTED_RADAR_TOKEN` ở hai nơi và redeploy VietNamAI nếu vừa đổi biến. Nếu Caddy chưa có chứng chỉ, kiểm tra DNS và cổng 80/443 trước.
- Chế độ Windows dùng lại khi bỏ cấu hình `HOSTED_RADAR_URL` và redeploy. Phiên từ Windows và phiên trên VPS được cấp riêng qua Telegram.
