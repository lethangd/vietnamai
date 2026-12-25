# Dùng Market Radar với bộ quét Windows

Mở **VietNamAI → Admin → Market Radar**. Bạn kết nối bộ quét và đăng nhập Telegram trên Windows. Sau đó bạn chọn mặt hàng, nguồn và tài khoản ngay trên web. Giữ máy có mạng, không để máy ngủ và giữ cửa sổ bộ quét mở trong lúc quét.

**Nếu đã dùng bản cũ**, đợi lượt quét đang chạy hoàn tất, đóng CMD cũ, tải ZIP mới rồi giải nén vào một thư mục mới. Mở `Chay-Worker-Radar.cmd` trong thư mục đó. Trên cùng tài khoản Windows, bộ quét sẽ dùng lại kết nối và các phiên Telegram còn hiệu lực.

## Lần đầu trên máy Windows

1. Trong Market Radar, bấm **Tải bộ quét Windows (.zip)**. Trong thư mục Tải xuống, nhấp chuột phải vào ZIP, chọn **Extract All / Giải nén tất cả** rồi mở thư mục đã giải nén. Gói có PDF minh họa từng bước.
2. Nếu máy chưa có Python 3.11 trở lên, tải bộ cài Windows từ [Python.org](https://www.python.org/downloads/windows/). Tích **Add python.exe to PATH** rồi bấm **Install Now**. Bộ quét tự cài thư viện Telegram khi chạy lần đầu.
3. Trên web, bấm **Thêm máy quét**, nhập tên như `Máy cửa hàng`, rồi bấm **Tạo mã kết nối → Sao chép mã**. Giữ mã cho riêng bạn.
4. Mở `Ket-Noi-May-Quet.cmd`. Khi cửa sổ đen yêu cầu mã, dán bằng **Ctrl+V** rồi nhấn **Enter**. Mã được ẩn trong lúc dán. Giữ cửa sổ mở đến khi hiện **Đã kết nối hàng đợi VietNamAI**. Trên web bấm **Làm mới kết nối** hoặc chờ web tự cập nhật.

## Thêm và đổi tài khoản Telegram

1. Mở `Them-Tai-Khoan-Telegram.cmd` và đặt tên dễ nhớ, ví dụ `Nguồn hàng Việt`.
2. Nếu CMD hỏi `api_id` và `api_hash`, đăng nhập [my.telegram.org](https://my.telegram.org/), vào **API development tools** và lấy hai giá trị từ ứng dụng Telegram của bạn. Nếu chưa có ứng dụng, điền tên và tên ngắn để tạo. Thiết lập này chỉ cần lần đầu trên tài khoản Windows đó.
3. Nhập số điện thoại Telegram. Số Việt Nam dùng dạng `0xxxxxxxxx` hoặc `+84xxxxxxxxx`. Nhập mã xác thực Telegram gửi, rồi nhập mật khẩu hai lớp nếu được hỏi. Mã có thể đến trong ứng dụng Telegram đang đăng nhập. Cửa sổ có thể ẩn ký tự khi nhập.
4. Khi CMD báo **Đã thêm tài khoản**, có thể đóng cửa sổ thêm tài khoản. Giữ cửa sổ bộ quét đang chạy. Chờ khoảng 10 giây, rồi trên web bấm **Làm mới kết nối**, chọn **Tài khoản Telegram** và bấm **Tải nhóm và kênh**. Muốn thêm tài khoản khác, chạy lại tệp thêm tài khoản. Muốn đổi sang tài khoản đã thêm, chỉ cần chọn trong ô trên web rồi tải lại nguồn.

Nếu máy từng chạy bộ quét và đã lưu phiên, tài khoản trước đây có thể hiện là **Tài khoản ban đầu**. Các phiên và thông tin API Telegram được lưu trong hồ sơ Windows. Chỉ ghép nối máy bạn tin cậy và phân quyền riêng cho người dùng bằng tài khoản quản trị hoặc staff của họ.

## Quét giá trên web

1. Mở `Chay-Worker-Radar.cmd` nếu cửa sổ bộ quét đã đóng. Nếu cửa sổ kết nối lần đầu vẫn đang mở, có thể dùng luôn cửa sổ đó. Mỗi tài khoản Windows chỉ cần chạy một cửa sổ bộ quét.
2. Chọn tài khoản Telegram và bấm **Tải mọi hộp thoại** để tải và chọn toàn bộ nhóm, kênh, chat riêng và bot mà tài khoản đọc được. Nếu chỉ cần nhóm và kênh, bấm **Tải nhóm và kênh**. Bạn có thể bỏ chọn từng nguồn hoặc bấm **Chọn tất cả**. Kiểm tra số nguồn đã chọn trước khi quét.
3. Chọn mặt hàng, ví dụ **CapCut Pro**, rồi bấm **Quét và tìm giá**. Bộ quét đọc tối đa 8 nguồn cùng lúc, tìm báo giá trong 7 ngày gần nhất và gửi các báo giá khớp về VietNamAI. Máy tự dùng thêm nhân CPU để phân tích bảng giá dài. Chỉ cần mở một cửa sổ bộ quét. Nguồn có tin mới nhất cũ hơn 7 ngày được tính là đã kiểm tra. Khi Telegram yêu cầu chờ, bộ quét tự giảm tốc rồi tiếp tục sau thời gian đó.
4. Trong kết quả, chọn loại tiền, thời hạn và tình trạng bảo hành để so sánh các gói tương đương. Xem các ô tổng hợp giá, sắp xếp danh sách và bấm **Mở bài gốc** để đối chiếu điều kiện bảo hành do người bán ghi.

## Khi gặp lỗi

| Trên màn hình | Cách xử lý |
| --- | --- |
| Máy quét ngoại tuyến | Mở `Chay-Worker-Radar.cmd`, kiểm tra Internet rồi bấm **Làm mới kết nối**. |
| Chưa có tài khoản Telegram | Mở `Them-Tai-Khoan-Telegram.cmd` và hoàn tất đăng nhập. Chờ khoảng 10 giây rồi làm mới kết nối. |
| Mã kết nối chưa đúng hoặc đã ngắt | Đóng cửa sổ bộ quét cũ. Tạo mã mới trên đúng trang VietNamAI bạn đang dùng và mở lại `Ket-Noi-May-Quet.cmd`. |
| Không thấy nhóm cần tìm | Chọn lại tài khoản đã tham gia nhóm, rồi bấm tải nguồn. Nếu cần đọc một topic riêng, dán link vào **Thêm một topic bằng link**. |
| Không tìm được Python | Cài Python cho Windows, bật **Add python.exe to PATH**, rồi mở lại tệp CMD. |

## Dành cho chủ shop

- Bản VietNamAI mới dùng bộ quét Windows theo mặc định. Để `MARKET_RADAR_MODE` trống trên Vercel. Nếu từng đặt `MARKET_RADAR_MODE=hosted`, gỡ biến và deploy lại. Chế độ Windows không cần Render, VPS, `HOSTED_RADAR_URL` hay `HOSTED_RADAR_TOKEN`.
- Nếu Supabase đã chạy cả [`market_radar_queue.sql`](../supabase/migrations/market_radar_queue.sql) và [`market_radar_workers.sql`](../supabase/migrations/market_radar_workers.sql), dùng lại thiết lập đó. Với dự án mới, chạy hai file theo thứ tự trên rồi deploy VietNamAI. Cấp quyền quản trị hoặc staff được phép sửa web cho người sử dụng.
- Mỗi người tạo mã máy quét ngay trên web. Mã này ghép với tài khoản VietNamAI đã tạo mã, nên không cần thay `MARKET_RADAR_WORKER_TOKEN` trên Vercel cho từng người. Máy đã ghép nối bằng mã có thể mở thẳng `Chay-Worker-Radar.cmd`.
