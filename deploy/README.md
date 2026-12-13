# Nook trên Docker

Stack gồm frontend Nginx và PocketBase 0.39.5, chạy dưới user không phải root, tự khởi động lại và có healthcheck. SQLite/ảnh nằm trong volume `nook_pb_data`; không đưa DB hoặc mật khẩu vào image/Git.

## VPS hiện tại

- Thư mục: `/home/dinhloi/nook`
- LAN: `http://192.168.1.14:8082`
- Tên miền HTTPS: `https://nook.erp2026.dpdns.org`
- Frontend tham gia network Docker `m720q-erp-clone_default` bằng alias `nook-web`, để Cloudflare Tunnel đang chạy truy cập được.
- Origin trong Cloudflare Tunnel: **`http://nook-web:8080`**. Hostname `nook.erp2026.dpdns.org` có CNAME được proxy tới tunnel hiện có; các hostname ERP được giữ nguyên. HTTPS kết thúc tại Cloudflare, tunnel chuyển đến frontend qua mạng Docker.
- PocketBase chỉ nằm trong network riêng của Nook, không publish cổng DB/admin ra host.

## Khởi chạy và cập nhật

```sh
cp deploy/docker.env.example .env
docker compose config --quiet
docker volume create nook_pb_data
docker compose up -d --build --wait
docker compose ps
```

Với máy khác, đổi IP bind, cổng LAN và network tunnel trong `.env` trước khi chạy. Network external phải tồn tại. Nếu khởi chạy với volume trống, cần tạo chủ tài khoản trước khi mở đường public. Khi chuyển kho hiện có, khôi phục bản backup PocketBase vào volume trước lần khởi động đầu tiên; user của PocketBase trong container là `10001:10001`.

Khi cập nhật chỉ build/up lại ứng dụng, giữ nguyên volume. Không dùng `docker compose down -v`. Chọn một nơi làm kho chính sau khi chuyển lên VPS; DB local và VPS không tự đồng bộ.

## Sao lưu

Trước khi cập nhật hoặc chuyển máy, dừng PocketBase và lưu toàn bộ volume (SQLite và storage) vào thư mục backup riêng. Ví dụ, chạy trên VPS trong thư mục Nook:

```sh
mkdir -p backups
chmod 700 backups
docker compose stop pocketbase
docker run --rm --user 0 --entrypoint /bin/sh \
  -v nook_pb_data:/data:ro -v "$PWD/backups:/backup" \
  nook-pocketbase -c 'tar -czf /backup/pb-data-backup.tar.gz -C /data .'
docker compose start pocketbase
chmod 600 backups/pb-data-backup.tar.gz
```

Đặt tên file backup riêng theo ngày để giữ các bản cũ. Lưu thêm bản sao ngoài VPS. Frontend không chứa dữ liệu riêng và có thể build lại từ source.

## Trạng thái kiểm tra khi triển khai

Đã kiểm tra HTTPS 200 với chứng chỉ hợp lệ, `/api/health` trả healthy, thiết lập chủ đã đóng và API kho trả 401 khi chưa đăng nhập. Tài khoản, profile, lịch sử, 14 cuộn và 14 file ảnh đã đối chiếu khớp bản sao nguồn khi chuyển lên VPS. Tài khoản đăng nhập Nook được giữ nguyên; không dùng tài khoản SSH để đăng nhập ứng dụng.

## Cập nhật sau khi tổ chức lại source

Frontend nằm trong `src/app`, `src/features`, `src/components`, `src/lib` và `src/styles`. Dockerfile vẫn copy toàn bộ `src`; build từ checkout sạch của commit cần triển khai. Nếu chuyển bằng archive, sau khi backup source hãy thay thư mục `src` bằng bản mới để loại file đã di chuyển, thay vì chồng file lên cây source cũ. Giữ `.env`, `backups` và volume `nook_pb_data` riêng. Chạy `npm run check` trước khi build image.
