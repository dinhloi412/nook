# Nook — Portal cá nhân

React + TypeScript + Vite, lưu dữ liệu vào PocketBase. Kho filament là ứng dụng đầu tiên; Ghi chú và Tài chính hiện là ý tưởng tương lai.

## Chạy local

Yêu cầu Node.js 22.12+ (đã kiểm tra trên Node 24) và PocketBase 0.39.5. Bản thực thi phù hợp nền tảng nằm tại `backend/bin/pocketbase`, không đưa vào Git. Có thể chỉ định đường dẫn khác bằng biến `POCKETBASE_BIN`.

```sh
npm install
npm run db
```

Mở terminal thứ hai:

```sh
npm run dev
```

Mở `http://localhost:5173`. Vite chuyển `/api/*` tới PocketBase ở `127.0.0.1:8090`; điện thoại truy cập cùng máy chủ frontend cũng dùng API qua proxy này.

## Tài khoản và dữ liệu hiện có

1. Lần đầu mở portal, tạo tài khoản chủ với email và mật khẩu riêng (12–128 ký tự).
2. Sau khi tạo chủ, endpoint thiết lập đóng lại; không có đăng ký công khai. Tài khoản Nook khác với superuser của trang quản trị PocketBase.
3. Nếu trình duyệt có kho cũ, chọn **Chuyển kho cũ**. Xác nhận trước khi thay thế kho trên DB. Bản gốc trong localStorage vẫn được giữ lại.
4. Đăng nhập cùng tài khoản trên thiết bị khác để tải dữ liệu DB. Dùng **Cài đặt → Tải lại dữ liệu DB** để lấy thay đổi từ thiết bị khác mà không tải lại trang.

Portal mới bắt đầu với kho trống. Không tự đưa dữ liệu mẫu lên DB. Bản sao lưu mẫu/cũ có thể được nhập nếu bạn chủ động chọn.

## Lưu trữ và API

- SQLite và file PocketBase: `backend/pb_data/`, được bỏ qua trong Git.
- Schema migration: `backend/pb_migrations/`, tự áp dụng khi khởi động backend.
- Collections: `nook_users`, `nook_profiles`, `nook_spools`, `nook_activities`.
- Mỗi record gắn với chủ sở hữu; API đọc theo tài khoản. Ghi dữ liệu qua endpoint có validation và transaction, không cho ghi trực tiếp qua REST collections.
- `GET /api/nook/store`: tải snapshot và revision của người đăng nhập.
- `PUT /api/nook/store`: ghi snapshot đã xác thực vào các bảng trong một transaction. Revision không khớp trả 409 để tránh ghi đè thay đổi từ tab khác.
- Chỉ cập nhật giao diện và báo thành công sau khi DB xác nhận. Lỗi lưu giữ nội dung form để thử lại; không tự chuyển về localStorage.
- Phiên đăng nhập lưu ở `nook.auth.v1` trong trình duyệt. Kho cũ `nook.portal.v1` chỉ được đọc để chuyển dữ liệu; không còn là nơi lưu kho đang sử dụng.
- Bản đầu gửi snapshot khi lưu, tối đa 5.000 cuộn và 30 hoạt động gần nhất. Chưa có realtime push; thay đổi mới được lấy khi tải lại dữ liệu hoặc mở phiên mới.

Xuất/nhập JSON trong Cài đặt là sao lưu dữ liệu ứng dụng. Cần sao lưu cả `pb_data` qua cơ chế backup PocketBase hoặc dừng backend trước khi sao chép thư mục; không chỉ sao chép file `data.db` đang chạy ở chế độ WAL.

Trang quản trị PocketBase: `http://127.0.0.1:8090/_/`. Nếu cần tạo superuser, thực hiện theo hướng dẫn khởi động trong log. Không đưa log chứa token hoặc database vào Git. Frontend không dùng token superuser.

## Triển khai VPS

Để chạy toàn bộ bằng Docker (frontend Nginx và PocketBase, volume dữ liệu riêng), xem [deploy/README.md](deploy/README.md) và `compose.yaml`. Bản cấu hình dành cho VPS hiện tại dùng cổng LAN 8082 và nối với network của Cloudflare Tunnel sẵn có.

- Dùng bản PocketBase Linux đúng kiến trúc VPS; không dùng bản macOS của máy phát triển.
- Giữ nguyên thư mục `backend/pb_data` qua các lần deploy; sao lưu ra ngoài VPS.
- Tạo tài khoản chủ trước khi công khai portal.
- Chạy PocketBase qua systemd với user riêng, giữ bind `127.0.0.1:8090`.
- Build frontend bằng `npm run build`, phục vụ `dist/` qua HTTPS bằng Caddy/Nginx.
- Reverse proxy `/api/*` về `127.0.0.1:8090`. Phần còn lại phục vụ frontend.
- Mặc định frontend gọi API cùng origin. Nếu dùng domain API riêng, thiết lập `VITE_POCKETBASE_URL` theo `.env.example` trước khi build. Biến này chỉ là địa chỉ public, không chứa secret.

## Kiểm tra

```sh
npm test
npm run test:db
npm run build
```

`test:db` khởi động PocketBase thật trên cổng trống với database tạm, kiểm tra tài khoản, quyền sở hữu, CRUD, tồn kho, xung đột phiên bản và dữ liệu qua lần khởi động lại. Các tài khoản thử chỉ nằm trong database tạm và được dọn sau kiểm tra.

## Cấu trúc

- `src/SessionGate.tsx`: thiết lập chủ, đăng nhập và tải dữ liệu ban đầu.
- `src/api.ts`: PocketBase SDK, repository và lỗi kết nối.
- `src/usePortalStore.ts`: chờ DB xác nhận, xử lý revision và tải lại.
- `src/App.tsx`: portal, registry ứng dụng và kho filament.
- `src/data.ts`: kiểu dữ liệu và định dạng sao lưu.
- `backend/pb_hooks`: API transaction và validation phía server.

Font Be Vietnam Pro tải từ Google Fonts, có font hệ thống dự phòng.

## Landing độc lập của bộ sưu tập

Chạy `npm run export:landing` trên máy có dữ liệu Nook để xuất `exports/filament/index.html`. Đây là một file HTML độc lập, nhúng toàn bộ ảnh, CSS và JavaScript; mở trực tiếp hoặc tải lên hosting tĩnh, không cần React server, PocketBase hay đăng nhập. Có tìm kiếm tiếng Việt không dấu, lọc chất liệu và xem ảnh lớn.

Trang chỉ chứa tên, hãng, loại, màu và ảnh của cuộn nhựa. Giá mua, khối lượng, ghi chú, vị trí, lịch sử, thông tin tài khoản và token không được xuất. Đây là bản chụp dữ liệu tại thời điểm xuất, không tự đồng bộ; chạy lại lệnh để cập nhật. File xuất chứa ảnh thực tế nên được bỏ qua trong Git. Nook không có thêm chức năng chia sẻ.

Để dùng DB hoặc vị trí xuất khác: `python3 scripts/export-landing.py --database /path/data.db --storage /path/storage --output /path/index.html`. Với DB nhiều tài khoản, thêm `--owner <id>` để chọn chủ kho. Script mở SQLite ở chế độ chỉ đọc và không thay đổi DB. Kiểm tra bằng `npm run test:landing`.

## Tiện ích giao diện

- Trang chủ mở nhanh ứng dụng và thêm cuộn nhựa, phần ý tưởng tương lai nằm bên dưới.
- Kho nhựa có sắp xếp theo ngày thêm, lượng còn lại hoặc tên; thống kê thu gọn được trên điện thoại.
- Dialog giữ tiêu đề và nút hành động luôn thấy khi cuộn nội dung.
- Giá mua, vị trí và ghi chú là thông tin tùy chọn; giá bỏ trống lưu 0 đ.
- Mật khẩu có nút hiện/ẩn, hỗ trợ trình quản lý mật khẩu và tự điền.

## Ảnh thực tế của cuộn nhựa

- Mỗi cuộn có một ảnh đại diện JPG, PNG hoặc WebP, tối đa 10 MB.
- Trong form thêm/sửa, dùng **Chọn ảnh** hoặc **Chụp ảnh** (camera trên thiết bị hỗ trợ). Có xem trước, bỏ ảnh và giữ lại ảnh cũ.
- File chỉ được gửi khi bấm Lưu. Thông tin cuộn và ảnh được xử lý cùng revision/transaction; hủy form không upload.
- Thẻ cuộn hiển thị ảnh thật khi có; bấm ảnh để xem bản đầy đủ. Cuộn chưa có ảnh vẫn dùng hình minh họa.
- PocketBase lưu ảnh tại `backend/pb_data/storage/`. Field ảnh được bảo vệ theo chủ sở hữu; frontend dùng file token ngắn hạn để tải ảnh và thumbnail.
- JSON xuất từ giao diện chỉ chứa thông tin cuộn và lịch sử, không chứa file ảnh. Nhập JSON với mã cuộn đang tồn tại giữ lại ảnh của cuộn đó; khôi phục sang máy chủ khác cần cả bản backup PocketBase gồm storage.
- Migration `1797140100_spool_photos.js` bổ sung field ảnh, giữ nguyên dữ liệu kho hiện có.

Có thể chạy thêm kiểm tra với ảnh JPEG trên máy bằng `NOOK_TEST_PHOTOS` (các đường dẫn ngăn bằng `|`) khi chạy `npm run test:db`. Ảnh thử chỉ được tải vào database tạm và dọn cùng DB thử.

## Biểu tượng website

`public/` chứa favicon SVG/ICO, Apple touch icon và icon manifest, dùng biểu tượng lưới từ logo Nook. Khi cần tạo lại PNG/ICO, chạy `python3 scripts/generate-icons.py` (chỉ dùng thư viện chuẩn Python). Web manifest hỗ trợ tên và icon khi lưu website ra màn hình chính.
