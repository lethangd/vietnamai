# Market Radar trên Render Free

Phương án lưu để tham khảo. Cấu hình hiện tại dùng [bộ quét Windows và tệp CMD](MARKET_RADAR_WORKER.md). Chỉ dùng các bước dưới đây nếu chủ shop chuyển lại sang Render và đặt `MARKET_RADAR_MODE=hosted` trên Vercel.

Render chạy bộ quét Python. VietNamAI vẫn xử lý đăng nhập web và giữ khóa quản trị Supabase. Phiên Telegram được mã hóa bằng khóa ở Render rồi lưu trong bucket riêng tư `market-radar-sessions` của Supabase. Bucket được tạo khi tài khoản Telegram đầu tiên liên kết thành công.

## Bật bản thử nghiệm

1. Dùng repo chứa bộ quét và `render.yaml`. Trong Render, chọn **New → Blueprint** và trỏ đến nhánh chứa cấu hình. Xem lại bản xem trước và xác nhận service có **plan Free** trước khi tạo. Blueprint tạo một Web Service, với tự động build theo commit đã tắt. [Cấu hình Blueprint của Render](https://render.com/docs/blueprint-spec)
2. Điền các biến bí mật ở Render:

   | Biến | Giá trị |
   | --- | --- |
   | `TELEGRAM_API_ID`, `TELEGRAM_API_HASH` | Thông tin ứng dụng Telegram dùng cho Market Radar |
   | `HOSTED_RADAR_TOKEN` | Token kết nối riêng, tạo bằng `openssl rand -hex 32` |
   | `RADAR_SESSION_KEY` | Khóa mã hóa phiên, tạo bằng `openssl rand -base64 32 \| tr '+/' '-_'` |
   | `RADAR_STORE_URL` | Địa chỉ gốc VietNamAI đã deploy, ví dụ `https://vietnamai.store` |

3. Trong Vercel, đặt `HOSTED_RADAR_URL` bằng địa chỉ HTTPS `*.onrender.com` của service và `HOSTED_RADAR_TOKEN` bằng đúng token ở Render. Deploy bản VietNamAI mới. Vercel tiếp tục dùng `NEXT_PUBLIC_SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` đã thiết lập.
4. Kiểm tra địa chỉ `https://TEN-SERVICE.onrender.com/healthz` trả về `{"ok":true}`. Sau đó mở **VietNamAI → Admin → Market Radar → Thêm tài khoản Telegram**, quét QR và thử tải nhóm. Nếu Render đang ngủ, web sẽ tự đợi dịch vụ khởi động. [Giới hạn Render Free](https://render.com/docs/free)

Bucket chỉ nhận nội dung đã mã hóa. Khóa `RADAR_SESSION_KEY` cần giữ ổn định giữa các lần deploy. Nếu đổi khóa, các phiên hiện có không thể mở bằng khóa mới. Các lượt quét và mã QR đang xử lý nằm trong bộ nhớ của Render. Phiên đã kết nối vẫn lưu sau khi Render ngủ. Bản này dùng để thử nghiệm trong hạn mức miễn phí.

Nếu cần chi phí bằng 0, chỉ triển khai trên workspace mà Render cho phép tạo dịch vụ Free khi không gắn phương thức thanh toán. Khi đó Render dừng dịch vụ lúc hết băng thông miễn phí và tạm ngưng build lúc hết lượt miễn phí. Nếu workspace báo `need_payment_info`, điều kiện này chưa đáp ứng. Giới hạn ở **Workspace Settings → Build Pipeline** chỉ áp dụng cho build. Workspace gắn thẻ vẫn có thể bị tính tiền băng thông vượt hạn mức. [Băng thông của Render](https://render.com/docs/outbound-bandwidth#faq) · [Giới hạn chi phí build](https://render.com/docs/build-pipeline#setting-a-spend-limit)
