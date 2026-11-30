# studio-ai · AI Art & Photography Studio

Phòng tối nhiếp ảnh AI hiện đại theo kiến trúc **MVVM (Next.js App Router + TypeScript)** ở Frontend và **Clean Layered MVP (FastAPI + Pillow/OpenCV + PostgreSQL 16)** ở Backend.

## Tính năng nổi bật

- **Thương hiệu & Dark Studio Mode:** Logo text **studio AI** trên nền phòng tối Deep Obsidian (`#0B0C0E`) kết hợp điểm nhấn tương phản cao Leica Amber (`#F5A623`) & Electric AI Cyan (`#22D3EE`).
- **4 Thể loại & 13 Mẫu nghệ thuật AI khởi đầu:**
  - **Chân dung (`portrait`):** Leica Editorial Studio, 90s Kodak Portra Film, Cyberpunk Neon Night, Fine Art Oil Painting.
  - **Đường phố (`street`):** Tokyo Rainy Midnight, Monochrome Street Story, Golden Hour Paris / Hanoi.
  - **Hoa cỏ (`botanical`):** Ethereal Morning Dew, Dark Moody Botanical, Watercolor Botanical Sketch.
  - **Động vật (`wildlife`):** National Geographic Wildlife, Royal Pet Portrait, Dreamy Forest Sunlight.
- **Xử lý hàng loạt (Batch Upload & Auto-Edit):**
  - Upload nhiều ảnh cùng lúc (`JPG`, `PNG`, `WEBP`, `HEIC`), gán 1 mẫu chung hoặc riêng từng ảnh.
  - Hàng đợi bất đồng bộ giới hạn đồng thời `Semaphore = 3`.
  - Hỗ trợ **Safe Fallback / Studio Local Demo Engine** bằng OpenCV/Pillow khi chưa cấu hình `OPENAI_API_KEY`.
- **Hậu kì Canvas thời gian thực chuẩn Lightroom/Photoshop:**
  - Live RGB Histogram + EXIF readout (`JetBrains Mono`).
  - Before/After interactive slider (Pointer Events hỗ trợ chuột, chạm ngón tay, Apple Pencil & bàn phím).
  - Zoom/Pan, Crop (`Gốc`, `1:1`, `4:5`, `16:9`), Rotate ±90°, Flip H/V.
  - 8 bộ màu LUT nhanh + Exposure, Contrast, Highlights, Shadows, Temperature, Saturation, Sharpen, Clarity, Film Grain, Vignette.
  - **Sync Batch Settings** (đồng bộ thông số hậu kì cho toàn bộ ảnh) & **Xuất JPG / ZIP**.
- **Adaptive Responsive (Desktop / iPad / iPhone Safari):**
  - Desktop (`>= 1280px`): Bố cục 3 cột chuẩn Lightroom + dải phim Batch phía dưới.
  - iPad (`768px - 1279px`): Canvas rộng + Floating Dock mở slide-over Drawer.
  - iPhone (`< 768px`): `100dvh`, vùng xem ảnh `52dvh`, Bottom Sheet 4 tab (`Batch`, `Style`, `AI Edit`, `Hậu kì`) và thanh hành động đáy tuân thủ `env(safe-area-inset-bottom)`.

## Chạy hệ thống bằng Docker Compose (Local)

```bash
docker compose up --build
```

Sau khi khởi động:
- **Frontend (`studio-ai` Web):** http://localhost:3004
- **Backend FastAPI Docs:** http://localhost:8009/docs
- **Health Check:** http://localhost:8009/api/health
- **PostgreSQL 16 (debug port):** `localhost:5439` (`photo_studio` / `studio_user`)

> **Lưu ý bảo mật:** Không commit file `.env`. Nếu muốn dùng OpenAI Image API thật, hãy truyền biến môi trường `OPENAI_API_KEY` từ shell hoặc tự sao chép `.env.example` sang `.env`. Nếu để trống, hệ thống tự động chạy chế độ **Studio Local Engine** an toàn.

## Chạy nhanh riêng Web Frontend (Dev Mode)

```bash
cd web
npm install
npm run dev
# Truy cập http://localhost:3004
```
# studio-ai
