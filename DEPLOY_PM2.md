# Hướng dẫn Deploy & Chạy Studio AI với PM2

Tài liệu này hướng dẫn cài đặt, cấu hình và vận hành **Studio AI** (Next.js 15 + FastAPI/OpenCV + PostgreSQL) trên Linux / VPS / cPanel server bằng **PM2**.

---

## 1. Yêu cầu hệ thống

- **Node.js**: `20.x` hoặc `22.x`
- **Python**: `3.11+` (có `venv` & `pip`)
- **PM2**: cài global (`npm install -g pm2`)
- **Database**: PostgreSQL 15/16 (cài local, cPanel PostgreSQL, hoặc Cloud như Neon/Supabase)
- **RAM khuyến nghị**: tối thiểu `2GB` (để `next build` và `opencv-python-headless` chạy mượt)

---

## 2. Clone source code

```bash
git clone git@github.com:bsv-quan/studio-ai.git ~/studio-ai
cd ~/studio-ai
```

---

## 3. Tạo Database PostgreSQL

### Cách A: VPS có quyền `sudo`
```bash
sudo -u postgres psql
```
```sql
CREATE USER studio_ai_user WITH PASSWORD 'MAT_KHAU_MANH';
CREATE DATABASE studio_ai OWNER studio_ai_user;
GRANT ALL PRIVILEGES ON DATABASE studio_ai TO studio_ai_user;

\c studio_ai
GRANT ALL ON SCHEMA public TO studio_ai_user;
\q
```

### Cách B: cPanel SSH không có `sudo` (nếu hosting có bật PostgreSQL)
Thay `myuser` bằng tên user cPanel của bạn (xem bằng lệnh `whoami`):
```bash
uapi Postgresql create_database name=myuser_studio_ai
uapi Postgresql create_user name=myuser_studio_user password='MAT_KHAU_MANH'
uapi Postgresql grant_all_privileges user=myuser_studio_user database=myuser_studio_ai
```

### Cách C: cPanel không hỗ trợ PostgreSQL (`This server does not support this functionality`)
Tạo database PostgreSQL miễn phí trên **Neon.tech** hoặc **Supabase**, sau đó lấy Connection String và đổi tiền tố thành `postgresql+asyncpg://...` kèm `?ssl=require`.

---

## 4. Cấu hình biến môi trường (`.env`)

Tạo file `.env` ở thư mục gốc `~/studio-ai/.env` (và đảm bảo `server/.env` hoặc biến môi trường khớp nhau):

```env
# Database (PostgreSQL AsyncPG)
DATABASE_URL=postgresql+asyncpg://studio_ai_user:MAT_KHAU_MANH@127.0.0.1:5432/studio_ai
# Nếu dùng Neon/Supabase:
# DATABASE_URL=postgresql+asyncpg://USER:PASSWORD@HOST/DB_NAME?ssl=require

# AI Engine
AI_MODE=openai
OPENAI_API_KEY=sk-your-openai-api-key
OPENAI_IMAGE_MODEL=gpt-image-2

# Backend / Frontend URLs
CORS_ORIGINS=https://tenmien.com
NEXT_PUBLIC_API_URL=https://tenmien.com
```

> **Lưu ý:** Nếu mật khẩu DB có ký tự đặc biệt (`@`, `#`, `/`, `?`), hãy URL-encode chúng (ví dụ `@` → `%40`).

---

## 5. Deploy & Khởi chạy với PM2

### Cách nhanh (1 lệnh duy nhất)
```bash
cd ~/studio-ai
chmod +x scripts/deploy-pm2.sh
./scripts/deploy-pm2.sh
```

Script `scripts/deploy-pm2.sh` sẽ tự động:
1. Tạo thư mục `logs/`, `server/storage/uploads`, `server/storage/outputs`.
2. Tạo Python virtualenv `server/.venv` và cài đặt `server/requirements.txt`.
3. Chạy `npm ci` và `npm run build` trong thư mục `web/`.
4. Khởi chạy / reload 2 tiến trình từ `ecosystem.config.cjs` và lưu trạng thái (`pm2 save`):
   - `studio-ai-server`: FastAPI (`http://127.0.0.1:8009`, 2 workers)
   - `studio-ai-web`: Next.js 15 (`http://127.0.0.1:3004`)

### Tự khởi động lại khi server reboot (nếu có quyền `sudo`)
```bash
pm2 startup
pm2 save
```

---

## 6. Trỏ Domain về PM2 (Reverse Proxy)

### Trên cPanel (Apache `.htaccess`)
Tạo hoặc sửa file `public_html/.htaccess` của domain `tenmien.com`:

```apache
RewriteEngine On
RewriteRule ^api/(.*)$ http://127.0.0.1:8009/api/$1 [P,L]
RewriteRule ^storage/(.*)$ http://127.0.0.1:8009/storage/$1 [P,L]
RewriteRule ^(.*)$ http://127.0.0.1:3004/$1 [P,L]
```

### Trên VPS (Nginx)
```nginx
server {
    listen 80;
    server_name tenmien.com;
    client_max_body_size 50M;

    location /api/ {
        proxy_pass http://127.0.0.1:8009;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 180s;
    }

    location /storage/ {
        proxy_pass http://127.0.0.1:8009;
        proxy_set_header Host $host;
    }

    location / {
        proxy_pass http://127.0.0.1:3004;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
}
```

---

## 7. Các lệnh quản lý PM2 & Cập nhật phiên bản

```bash
# Kiểm tra trạng thái service
pm2 status

# Xem log realtime (cả web và server)
pm2 logs

# Xem riêng log backend hoặc frontend
pm2 logs studio-ai-server --lines 100
pm2 logs studio-ai-web --lines 100

# Khởi động lại sau khi đổi .env
pm2 restart ecosystem.config.cjs --update-env

# Kiểm tra health API
curl http://127.0.0.1:8009/api/health
```

### Cập nhật khi có code mới
```bash
cd ~/studio-ai
git pull origin main
./scripts/deploy-pm2.sh
```

---

## 8. Xử lý lỗi thường gặp

- **`next build` bị kill (OOM / thiếu RAM)**: tăng giới hạn heap hoặc build với `NODE_OPTIONS="--max-old-space-size=1536" npm run build`.
- **Lỗi kết nối DB**: kiểm tra `pm2 logs studio-ai-server` và test lại chuỗi `DATABASE_URL`.
- **Upload ảnh lớn báo `413 Request Entity Too Large`**: tăng `client_max_body_size 50M;` trong Nginx hoặc `LimitRequestBody` trong Apache.
