# Rà soát UI/UX Nook

Đã áp dụng skill `ui-ux-pro-max`, đối chiếu các nhóm accessibility, tương tác, responsive, typography, biểu mẫu và điều hướng. Kiểm tra giao diện thật qua trình duyệt preview.

## Nhận xét

Hướng thiết kế phù hợp portal cá nhân: nhẹ, nhất quán, ứng dụng hoạt động phân biệt rõ với ý tưởng tương lai. Bản đầu cần cải thiện khả năng đọc và thao tác; không cần đổi toàn bộ phong cách.

## Các vấn đề đã sửa

- Chữ phụ nhỏ và tương phản thấp: chuẩn hóa thang chữ, tăng độ đậm của chữ phụ; nội dung chính trên điện thoại dùng 16px.
- Vùng bấm nhỏ: các nút chính, nút biểu tượng và trường nhập có vùng tương tác tối thiểu 44px; toàn bộ thẻ ứng dụng đang hoạt động là liên kết.
- Menu điện thoại bị focus dù đang ẩn: dùng inert, giữ focus trong menu khi mở, hỗ trợ Escape, trả focus về nút mở và khóa cuộn nền.
- Dialog thiếu tên và quản lý focus: thêm tên truy cập, đưa focus vào trường đầu tiên, giữ Tab trong dialog và khôi phục focus khi đóng.
- Biểu mẫu chưa chỉ rõ lỗi: đánh dấu trường bắt buộc, chia nhóm, lỗi ngay dưới trường, aria-describedby, tổng hợp lỗi có thể focus và liên kết tới trường. Lỗi đã sửa được gỡ khi nhập lại.
- Form dễ mất thông tin khi hủy: xác nhận bỏ thay đổi và giữ bản nháp khi tiếp tục chỉnh sửa.
- Skip link làm thay đổi hash route: chuyển focus tới nội dung mà giữ nguyên trang.
- Bộ lọc bị mất từ khóa khi chuyển trang: giữ trạng thái, bổ sung số kết quả và nút xóa lọc.
- Trạng thái lưu dễ gây hiểu nhầm: hiển thị khi lưu thất bại; lỗi nhập bản sao lưu giữ trên trang thay vì tự biến mất cùng toast.
- Input file ẩn bị CSS ghi đè: đảm bảo thuộc tính hidden luôn được tôn trọng.
- Trang chủ điện thoại dài và lặp lời chào: rút ngắn nội dung giới thiệu, giảm nội dung phụ và thẻ ý tưởng tương lai.

## Xác minh

- Không cuộn ngang trên 4 trang ở viewport 375×812, 768×1024, 1440×1000.
- Kiểm tra ngang 812×375 ở trang chủ, kho nhựa và cài đặt; thanh điều hướng cuộn được khi chiều cao thấp.
- Thao tác bàn phím thật: menu mở/đóng, Shift+Tab, Escape; dialog focus ban đầu, Tab vòng trong và focus trở lại nút mở.
- axe-core với các nhóm wcag2a, wcag2aa, wcag21aa, wcag22aa: lần kiểm tra desktop cuối không có violation hoặc incomplete trên cả 4 trang. Lần kiểm tra mobile không có violation; chữ avatar từng được báo cần kiểm tra thủ công và đã tăng tương phản sau đó.
- 10 bài kiểm tra chức năng/khả năng truy cập đều đạt; TypeScript và production build đạt.

## Giới hạn

Đây là kiểm tra theo tác vụ và viewport trình duyệt, chưa phải chứng nhận WCAG. Chưa có thử nghiệm với người dùng thật, trình đọc màn hình thực tế hoặc bàn phím ảo trên iPhone/Android. Cần các bước đó trước khi kết luận đạt đầy đủ accessibility trên mọi thiết bị.

## Đợt tinh gọn luồng sử dụng

- Dialog có tiêu đề/nút đóng và thanh hành động cố định, chỉ cuộn nội dung; khóa cuộn trang phía sau. Form thêm/sửa dùng chung cấu trúc này với các dialog xác nhận và ghi nhận sử dụng.
- Giá mua chuyển vào mục thông tin tùy chọn cùng vị trí và ghi chú. Bỏ trống giá lưu 0 đ; có giải thích ngay trong form. Thông tin cũ vẫn được giữ khi sửa.
- Trang chủ ưu tiên ứng dụng đang hoạt động, thao tác thêm cuộn và tổng quan/gần đây. Bỏ banner giới thiệu lớn; các ý tưởng tương lai chuyển thành danh sách nhỏ ở cuối.
- Điện thoại mặc định thu gọn thống kê kho; tìm kiếm và bộ sưu tập xuất hiện sớm hơn. Có sắp xếp mới/cũ, lượng còn lại và tên.
- Đăng nhập có hiện/ẩn mật khẩu, giữ autofill, giá trị và trạng thái bàn phím. Sửa thứ bậc slogan desktop; giảm các thuật ngữ backend trong nội dung sử dụng thường xuyên.
- Xác minh: 18 bài kiểm tra giao diện/logic, 7 bài kiểm tra với PocketBase thật trên DB tạm và production build đều đạt. Trình duyệt kiểm tra các component thật với repository trong bộ nhớ để không sửa kho người dùng. Không cuộn ngang ở mobile/tablet; axe không báo violation trên 4 trang mobile và dialog nhập nhựa. Vị trí header/footer không đổi khi cuộn nội dung dialog.
