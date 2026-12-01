# DỰ ÁN: AI ART & PHOTOGRAPHY STUDIO (MVP / MVVM ARCHITECTURE)
**Tài liệu Đặc tả Kỹ thuật & Hướng dẫn Triển khai cho AI Agent**

---

## 1. QUY TẮC BẢO MẬT & RÀNG BUỘC HỆ THỐNG (CRITICAL RULES)

1. **TUYỆT ĐỐI KHÔNG ĐỌC / GHI / TRUY XUẤT FILE `.env`**:
   - Agent không được phép đọc nội dung file `.env`, `.env.local`, hoặc bất kỳ file chứa secret nào trong workspace.
   - Mọi biến môi trường trong code phải đọc thông qua biến hệ thống chuẩn (`os.getenv` ở Python, `process.env` ở Next.js) với giá trị mặc định an toàn (*fallback/placeholder*) để hệ thống khởi động được ngay cả khi chưa cấu hình API key thật.
   - Chỉ tạo file mẫu `.env.example` với các key rỗng để người dùng tự điền sau.
2. **MÔI TRƯỜNG CHẠY LOCAL DOCKER**:
   - Toàn bộ hệ thống chạy qua `docker-compose.yml` ở môi trường local trước.
   - **Frontend (Next.js):** Port `3004` (`http://localhost:3004`).
   - **Backend (Python FastAPI):** Port `8009` (`http://localhost:8009`).
   - **Database (PostgreSQL 16):** Port nội bộ `5432` (hoặc expose `5439` nếu cần debug ngoài container).
3. **THIẾT KẾ ĐA NỀN TẢNG (RESPONSIVE & iOS/iPadOS FIRST)**:
   - Tối ưu trải nghiệm chạm (touch gestures), hỗ trợ Safari trên **iPhone & iPad** (`100dvh`, `env(safe-area-inset-*)`, ngăn chặn zoom tự động khi focus input `font-size >= 16px`, thao tác vuốt thanh kéo Before/After mượt mà bằng Pointer Events).

---

## 2. TỔNG QUAN KIẾN TRÚC & TECH STACK

Hệ thống áp dụng mô hình **MVVM (Model - View - ViewModel)** ở Frontend và **Clean Layered MVP** ở Backend để tách biệt rõ giao diện nhiếp ảnh, logic xử lý ảnh hàng loạt (Batch), và dịch vụ AI.

### 2.1. Tech Stack
- **Frontend (`./web`):**
  - Framework: **Next.js (App Router, TypeScript)**.
  - Styling: **Tailwind CSS** + **Lucide Icons** + **Framer Motion** (chuyển động mượt chuẩn studio nhiếp ảnh).
  - Client Image Engine: **HTML5 Canvas / WebGL filters** + thư viện chỉnh sửa ảnh trực quan tích hợp (crop, rotate, curves/color grading, LUTs, film grain, vignette, sharpen) chạy tức thì không tốn API.
  - State & MVVM: Custom Hooks đóng vai trò **ViewModel** (`useStudioViewModel`, `useBatchQueueViewModel`, `usePostProcessViewModel`).
- **Backend (`./server`):**
  - Framework: **Python 3.11+ / FastAPI** (bất đồng bộ `async/await`).
  - Image Processing: **Pillow (PIL)**, **OpenCV-headless** (tiền xử lý, chuẩn hóa kích thước, làm nét vi mô *unsharp mask*, chuyển đổi định dạng).
  - AI Orchestration: **OpenAI Python SDK** (Image Edit / Generation + Vision Prompt Enhancer) thiết kế theo *Adapter Pattern* (dễ cắm thêm Replicate/fal.ai Upscaler sau này).
  - Background Batch Worker: **FastAPI BackgroundTasks** (hoặc hàng đợi nội bộ kết hợp cập nhật trạng thái vào PostgreSQL).
- **Database (`postgres`):**
  - **PostgreSQL 16** + **SQLAlchemy (Async)** + **Alembic** (migration tự động khi khởi động container).

---

## 3. PHONG CÁCH THIẾT KẾ UI/UX (MODERN PHOTOGRAPHY STUDIO)

### 3.1. Thẩm mỹ & Bảng màu (Visual Identity)
- **Cảm hứng:** Giao diện phòng tối nhiếp ảnh hiện đại (*Capture One / Adobe Lightroom / Leica Gallery*).
- **Chế độ màu mặc định:** **Dark Studio Mode** giúp đánh giá màu sắc ảnh chính xác nhất:
  - Background chính: `#0B0C0E` (Deep Obsidian)
  - Surface / Panel công cụ: `#14161A` với viền mảnh `#24272E` (`1px solid`)
  - Accent màu nhấn: `#E5A93C` (Warm Amber / Leica Brass) hoặc `#F4F4F5` (Crisp Silver)
  - Typography: Font không chân hiện đại (`Inter` / `Plus Jakarta Sans`) kết hợp font monospace (`JetBrains Mono`) cho thông số EXIF, độ phân giải, tỷ lệ khung hình.

### 3.2. Bố cục Adaptive trên 3 thiết bị
1. **Desktop (`>= 1280px`):** Bố cục 3 cột cổ điển:
   - *Trái (280px):* Danh sách ảnh Batch upload hàng loạt + Bộ lọc Thể loại & Template nghệ thuật.
   - *Giữa (Fluid):* Canvas hiển thị chính với thanh kéo so sánh **Before / After**, công cụ Zoom/Pan, Crop.
   - *Phải (320px):* Bảng điều khiển AI Prompt/Fidelity + Thanh trượt Hậu kì màu sắc & Làm nét.
2. **Tablet / iPad (`768px - 1279px` - iPadOS tối ưu):**
   - Canvas chiếm 65% chiều cao/rộng màn hình; thanh công cụ chuyển thành **Floating Dock / Slide-over Drawer** hỗ trợ thao tác chạm bằng ngón tay hoặc Apple Pencil.
   - Filmstrip ảnh Batch nằm ngang gọn gàng phía dưới Canvas.
3. **Mobile / iPhone (`< 768px` - iOS Safari tối ưu):**
   - Màn hình chia 2 vùng: Vùng xem ảnh + Before/After ở nửa trên (`52dvh`), **Bottom Sheet vuốt lên/xuống** ở nửa dưới chứa 4 tab: `Batch (Ảnh)`, `Style (Mẫu)`, `AI Edit`, `Hậu kì`.
   - Nút hành động chính (*Tạo tất cả / Tải xuống*) cố định tại vùng an toàn đáy màn hình (`pb-[env(safe-area-inset-bottom)]`).

---

## 4. CẤU TRÚC THƯ MỤC DỰ ÁN (MVVM & CLEAN MVP)

```text
ai-photo-studio/
├── docker-compose.yml
├── .env.example                      # Chỉ chứa tên biến mẫu, KHÔNG có giá trị thật
├── web/                              # Next.js Frontend (Port 3004)
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── app/
│       │   ├── layout.tsx            # Cấu hình viewport iOS, font, theme dark
│       │   ├── page.tsx              # Studio Workspace chính
│       │   └── gallery/page.tsx      # Thư viện ảnh đã xử lý
│       ├── models/                   # [M] Data Models & Interfaces
│       │   ├── photo.model.ts        # BatchItem, EditHistory, PostProcessParams
│       │   └── template.model.ts     # CategoryType, ArtTemplate, PromptConfig
│       ├── viewmodels/               # [VM] State & Business Logic Hooks
│       │   ├── useBatchViewModel.ts  # Quản lý upload nhiều file, tiến độ từng ảnh
│       │   ├── useStudioViewModel.ts # Chọn ảnh active, gọi API AI, undo/redo
│       │   └── useEditorViewModel.ts # Xử lý hậu kì Canvas thời gian thực
│       ├── views/                    # [V] UI Components thuần hiển thị
│       │   ├── layout/               # TopHeader, MobileBottomSheet, TabletDrawer
│       │   ├── canvas/               # BeforeAfterViewer, CropRotateTool, ZoomStage
│       │   ├── batch/                # MultiUploadZone, BatchFilmstrip, BatchProgressBar
│       │   ├── templates/            # CategoryTabs, TemplateGrid, PromptCustomizer
│       │   └── postprocess/          # ColorSliders, FilterPresets, SharpenControl
│       ├── services/                 # API Client gọi sang Python Server (:8009)
│       │   └── api-client.ts
│       └── data/
│           └── default-templates.ts  # Dữ liệu mẫu 4 thể loại khởi đầu
│
└── server/                           # Python FastAPI Backend (Port 8009)
    ├── Dockerfile
    ├── requirements.txt
    └── app/
        ├── main.py                   # Entrypoint FastAPI, CORS, Static files
        ├── core/
        │   ├── config.py             # Đọc os.getenv() an toàn, không đọc file .env
        │   └── database.py           # Kết nối Async PostgreSQL
        ├── models/                   # SQLAlchemy ORM Models
        │   ├── batch_job.py          # Bảng batch_jobs & photo_items
        │   └── template.py           # Bảng art_templates
        ├── schemas/                  # Pydantic DTOs (Request/Response)
        │   └── photo_schema.py
        ├── repositories/             # Truy vấn Database
        │   └── photo_repository.py
        ├── services/                 # Business Logic & AI Pipeline
        │   ├── prompt_builder.py     # Xây dựng prompt theo 4 thể loại & khóa chủ thể
        │   ├── openai_service.py     # Gọi OpenAI Image API (có Mock Mode khi chưa có key)
        │   ├── image_processor.py    # Pillow/OpenCV: resize, sharpen, upscale, hậu kì
        │   └── batch_worker.py       # Xử lý tự động hàng loạt nhiều ảnh upload cùng lúc
        ├── api/routes/
        │   ├── health.py             # GET /api/health
        │   ├── templates.py          # GET /api/templates (4 thể loại)
        │   ├── batch.py              # POST /api/batch/upload-and-process, GET /api/batch/{id}
        │   └── enhance.py            # POST /api/photos/{id}/sharpen (Làm nét & hậu kì server)
        └── storage/                  # Thư mục lưu ảnh local volume (/uploads, /outputs)
```

---

## 5. ĐẶC TẢ 4 THỂ LOẠI & BỘ TEMPLATE KHỞI ĐẦU

Hệ thống khởi tạo sẵn **4 thể loại chính** kèm ít nhất **3-4 template nghệ thuật** mỗi loại trong `default-templates.ts` và seed vào PostgreSQL:

1. **Chân dung (`portrait`):**
   - *Leica Editorial Studio:* Ánh sáng Rembrandt mềm, nền studio tối giản, giữ nguyên cấu trúc khuôn mặt và kết cấu da tự nhiên (`fidelity: high`).
   - *90s Kodak Portra Film:* Màu phim ấm áp, hạt phim nhẹ, ánh sáng hoàng hôn tự nhiên, xóa phông 85mm f/1.4.
   - *Cyberpunk Neon Night:* Ánh sáng viền xanh-đỏ tương phản cao, bối cảnh phố đêm mưa phản chiếu, giữ nét mặt gốc.
   - *Fine Art Oil Painting:* Chuyển chất liệu tranh sơn dầu cổ điển, giữ thần thái và tỷ lệ gương mặt.
2. **Đường phố (`street`):**
   - *Tokyo Rainy Midnight:* Phản chiếu đèn neon trên mặt đường ướt, tông màu điện ảnh Teal & Orange.
   - *Monochrome Street Story:* Đen trắng tương phản cao kiểu Henri Cartier-Bresson, nhấn mạnh ánh sáng và bóng đổ.
   - *Golden Hour Paris / Hanoi:* Nắng xiên chiều ấm áp, chiều sâu không gian, giữ nguyên kiến trúc và dòng người chính.
3. **Hoa cỏ (`botanical`):**
   - *Ethereal Morning Dew:* Sương sớm long lanh, ánh sáng ngược xuyên cánh hoa, bokeh mềm mịn như mơ.
   - *Dark Moody Botanical:* Nền tối trầm mặc kiểu tranh tĩnh vật Hà Lan, làm nổi bật sắc độ và gân lá/cánh hoa.
   - *Watercolor Botanical Sketch:* Phong cách màu nước nghệ thuật trên nền giấy mỹ thuật có vân.
4. **Động vật (`wildlife`):**
   - *National Geographic Wildlife:* Độ nét lông cực cao, ánh sáng tự nhiên hoang dã, tách nền mượt mà.
   - *Royal Pet Portrait:* Chân dung thú cưng phong cách quý tộc cổ điển, ánh sáng studio ấm áp.
   - *Dreamy Forest Sunlight:* Tia nắng xuyên tán rừng (*god rays*), giữ nguyên biểu cảm và bộ lông của chủ thể.

---

## 6. LUỒNG XỬ LÝ HÀNG LOẠT (BATCH UPLOAD & AUTO-EDIT)

1. **Upload nhiều file cùng lúc:**
   - Hỗ trợ kéo thả hoặc chọn nhiều ảnh từ thư viện ảnh trên iPhone/iPad/Desktop (`JPG, PNG, WEBP, HEIC` convert trên client trước nếu cần).
   - Cho phép chọn **1 Template chung cho toàn bộ Batch** HOẶC gán riêng từng Template cho từng ảnh.
2. **Xử lý tự động trên Backend (`batch_worker.py`):**
   - Tạo `batch_job` trong PostgreSQL với danh sách `photo_items` ở trạng thái `queued`.
   - Xử lý bất đồng bộ có giới hạn đồng thời (*Semaphore = 3*) để không quá tải RAM/API:
     - Bước 1: Tiền xử lý chuẩn hóa kích thước & giữ tỷ lệ gốc.
     - Bước 2: Gọi `openai_service.py` để biến đổi theo chủ đề/bối cảnh (Nếu `OPENAI_API_KEY` chưa được thiết lập, tự động chạy **Safe Fallback / Demo Filter Mode** bằng OpenCV/Pillow để người dùng vẫn test được toàn bộ luồng UI và hậu kì mà không bị crash).
     - Bước 3: Chạy bước **Làm nét thông minh (Smart Sharpen & Detail Enhancement)** nếu người dùng bật tùy chọn *Auto Sharpen*.
   - Frontend polling hoặc nhận cập nhật tiến độ từng ảnh (`queued` -> `processing` -> `completed` / `failed`).
3. **Công cụ Hậu kì Trực tiếp trên Web (Client Canvas Editor):**
   - Sau khi AI trả về kết quả (hoặc ngay trên ảnh gốc), người dùng có thể chỉnh trực tiếp trên trình duyệt:
     - **Cơ bản:** Cắt (Crop theo tỷ lệ `1:1`, `4:5`, `16:9`, `Original`), Xoay, Lật.
     - **Ánh sáng & Màu sắc:** Exposure, Contrast, Highlights, Shadows, Saturation, Temperature (Ấm/Lạnh).
     - **Nghệ thuật & Làm nét:** Sharpen (Độ nét), Clarity (Độ trong), Film Grain (Hạt phim), Vignette (Tối 4 góc), và 8 bộ màu LUT nhanh.
   - Hỗ trợ nút **"Áp dụng thông số hậu kì này cho tất cả ảnh trong Batch"** (Sync Settings giống Lightroom).

---

## 7. CẤU HÌNH DOCKER COMPOSE (LOCAL)

Agent phải tạo `docker-compose.yml` ở thư mục gốc với cấu hình chuẩn:

- **`db` (PostgreSQL 16):**
  - Database: `photo_studio`, User: `studio_user`, Password: `studio_local_password` (chỉ dùng cho môi trường local docker).
  - Volume lưu trữ dữ liệu bền vững `postgres_data`.
  - Healthcheck `pg_isready` trước khi `server` khởi động.
- **`server` (Python FastAPI):**
  - Build từ `./server/Dockerfile`.
  - Map port: `"8009:8009"`.
  - Volume: `./server/storage:/app/storage` để giữ ảnh upload và ảnh xuất ra.
  - Environment nhận từ host (nếu có): `OPENAI_API_KEY=${OPENAI_API_KEY:-}`, `DATABASE_URL=postgresql+asyncpg://studio_user:studio_local_password@db:5432/photo_studio`.
- **`web` (Next.js):**
  - Build từ `./web/Dockerfile`.
  - Map port: `"3004:3004"`.
  - Environment: `NEXT_PUBLIC_API_URL=http://localhost:8009`.

---

## 8. KẾ HOẠCH THỰC THI TỪNG BƯỚC CHO AGENT (EXECUTION PLAN)

Agent thực hiện tuần tự theo 5 giai đoạn sau và kiểm tra kỹ sau mỗi bước:

- **Bước 1: Khởi tạo cấu trúc thư mục & Docker Infrastructure**
  - Tạo đầy đủ cây thư mục `web/`, `server/`, `docker-compose.yml`, `.env.example` (tuyệt đối không đụng vào file `.env`).
- **Bước 2: Xây dựng Backend Python FastAPI & PostgreSQL (`:8009`)**
  - Viết models SQLAlchemy, tự động tạo bảng và seed dữ liệu 4 thể loại (`portrait`, `street`, `botanical`, `wildlife`) khi app khởi động.
  - Xây dựng `prompt_builder.py`, `openai_service.py` (có chế độ giả lập/fallback mượt mà khi chưa có API key), `image_processor.py` (làm nét ảnh bằng Unsharp Mask + CLAHE cân bằng chi tiết).
  - Xây dựng API upload nhiều file và worker xử lý hàng loạt.
- **Bước 3: Xây dựng Frontend Next.js theo kiến trúc MVVM (`:3004`)**
  - Xây dựng các Models và ViewModels (`useBatchViewModel`, `useStudioViewModel`, `useEditorViewModel`).
  - Thiết kế UI Dark Studio sang trọng, tối ưu thao tác cảm ứng trên iPhone/iPad (Safari) và Desktop.
  - Tích hợp công cụ chỉnh sửa ảnh Canvas đa năng (Crop, Rotate, Color Grading, LUTs, Sharpen, Grain, Vignette) + Before/After Slider + Sync hậu kì hàng loạt.
- **Bước 4: Kết nối End-to-End & Xử lý lỗi biên**
  - Kiểm tra luồng upload 5-10 ảnh cùng lúc, theo dõi tiến độ từng ảnh, chỉnh hậu kì và tải xuống từng ảnh hoặc tải toàn bộ dạng file `.zip`.
- **Bước 5: Hướng dẫn chạy kiểm thử Docker**
  - Cung cấp lệnh `docker compose up --build` và danh sách kiểm tra nghiệm thu trên Desktop, iPad và iPhone.