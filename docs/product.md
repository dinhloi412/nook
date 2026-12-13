# Nook — Portal cá nhân

Portal là khung chung cho nhiều ứng dụng độc lập. Quản lý vật liệu in 3D là ứng dụng đầu tiên, không quyết định tên hoặc cấu trúc portal.

## Bản đầu
- Trang chủ: danh sách ứng dụng, lối tắt, tổng quan kho vật liệu.
- Kho nhựa: tìm kiếm, lọc, thêm, sửa, xóa, ghi nhận sử dụng.
- Cài đặt: tên hiển thị, xuất dữ liệu JSON để sao lưu.
- Dữ liệu lưu trên PocketBase theo tài khoản; đăng nhập từ thiết bị khác để tải kho chung.
- Các ứng dụng tương lai chỉ hiển thị là ý tưởng, không giả lập chức năng.

## Giao diện
Nền trắng ấm, chữ đậm tối, điểm nhấn xanh teal; khoảng trắng rộng, đường viền mảnh. Thanh điều hướng trái trên desktop, điều hướng gọn trên điện thoại. Mỗi ứng dụng có địa chỉ riêng qua hash để hỗ trợ nút quay lại của trình duyệt.

## Cấu trúc mở rộng
Registry ứng dụng khai báo id, tên, mô tả, biểu tượng và trạng thái. Dữ liệu vật liệu tách khỏi phần khung portal. Tài khoản mới bắt đầu với kho trống. Có luồng chuyển kho cũ từ localStorage và nhập/xuất JSON, có xác nhận trước khi thay thế DB.

## Ảnh thực tế

Mỗi cuộn có một ảnh đại diện tùy chọn. Người dùng chọn ảnh hoặc chụp bằng camera trên điện thoại, xem trước rồi lưu. Có thể đổi, bỏ hoặc giữ lại ảnh cũ. Ảnh được bảo vệ theo tài khoản trong PocketBase và có chế độ xem đầy đủ; không tự nhận dạng thông số hoặc gán ảnh nhiều cuộn vào một vật liệu.
