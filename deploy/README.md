# Nook trên Docker

Stack gồm frontend Nginx và PocketBase 0.39.5, chạy dưới user không phải root, tự khởi động lại và có healthcheck. SQLite/ảnh nằm trong volume `nook_pb_data`; không đưa DB hoặc mật khẩu vào image/Git.

## VPS hiện tại

- Thư mục: `/home/dinhloi/nook`
- LAN: `http://192.168.1.14:8082`
- Tên miền dự kiến: `https://nook.erp2026.dpdns.org`
- Frontend tham gia network Docker `m720q-erp-clone_default` bằng alias `nook-web`, để Cloudflare Tunnel đang chạy truy cập được.
- Origin của hostname mới trong Cloudflare Tunnel: **`http://nook-web:8080`**. Tạo route Published application/Public hostname cho `nook.erp2026.dpdns.org`; Cloudflare tạo DNS tương ứng. Không thay các hostname hiện có.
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
