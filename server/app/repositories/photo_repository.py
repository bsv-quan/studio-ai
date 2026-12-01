from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.models.batch_job import BatchJob, PhotoItem
from app.models.template import ArtTemplate


def _safe_unlink(file_path: str | None) -> None:
    if not file_path:
        return
    try:
        target = Path(file_path).resolve()
        storage_root = settings.storage_dir.resolve()
        if storage_root in target.parents and target.is_file() and target.name != ".gitkeep":
            target.unlink(missing_ok=True)
    except Exception:
        pass

SEED_TEMPLATES: list[dict] = [
    # 1. Chân dung (portrait) — 8 templates
    {
        "id": "portrait-leica-editorial",
        "category": "portrait",
        "name": "Leica Editorial Studio",
        "subtitle": "Rembrandt mềm · Nền studio tối giản",
        "description": "Ánh sáng Rembrandt mềm, nền studio tối giản, giữ nguyên cấu trúc khuôn mặt và kết cấu da tự nhiên.",
        "prompt_base": "Transform lighting into a Leica editorial studio portrait with soft Rembrandt key light from 45 degrees, clean minimal dark charcoal backdrop, crisp catchlights in the eyes, shot on 50mm f/1.4 Summilux lens with natural skin pores and fabric texture.",
        "default_fidelity": "high",
        "filter_profile": "leica_editorial",
        "accent_from": "#F5A623",
        "accent_to": "#2C2418",
        "sort_order": 1,
    },
    {
        "id": "portrait-japanese-airy",
        "category": "portrait",
        "name": "Trong trẻo Nhật Bản (Airy Clear)",
        "subtitle": "Ánh sáng cửa sổ dịu · Bóng mở trong vắt · Da tự nhiên",
        "description": "Phong cách ảnh trong trẻo chuẩn Nhật Bản: nâng sáng vùng tối, khử ám vàng đục sang trắng ngà tinh khiết, màu pastel nhẹ và giữ nguyên kết cấu da thật.",
        "prompt_base": "Transform lighting and color grade into Japanese airy clear photography: lift deep shadows into transparent bright midtones, neutralize muddy yellow cast into clean cool-ivory highlights and soft pastel-neutral undertones, diffused morning window light, shot on Fujifilm GFX 100S 80mm f/2.2.",
        "default_fidelity": "high",
        "filter_profile": "japanese_airy",
        "accent_from": "#7DD3FC",
        "accent_to": "#1E3A5F",
        "sort_order": 2,
    },
    {
        "id": "portrait-korean-clean",
        "category": "portrait",
        "name": "Korean Clean Studio Glow",
        "subtitle": "Sáng mịn Hàn Quốc · Ánh sáng dịu · Tông da sạch",
        "description": "Ánh sáng khuếch tán kiểu studio Seoul, tông da sạch trong sáng khỏe khoắn, ánh mắt có catchlight lung linh mà không bệt giả.",
        "prompt_base": "Elevate into a clean Korean editorial portrait with soft diffused north-facing studio window light, bright luminous neutral skin tones, gentle airy contrast, delicate catchlights in eyes, shot on 85mm f/1.8 lens with authentic skin micro-texture.",
        "default_fidelity": "high",
        "filter_profile": "korean_clean",
        "accent_from": "#F9A8D4",
        "accent_to": "#3B2639",
        "sort_order": 3,
    },
    {
        "id": "portrait-subject-pop",
        "category": "portrait",
        "name": "Nổi bật chủ thể (Subject Pop 85mm)",
        "subtitle": "Tách nền 85mm f/1.2 · Rim light · Chủ thể sắc nét",
        "description": "Làm dịu nhẹ độ sáng và tương phản hậu cảnh, tạo chiều sâu bokeh 85mm f/1.2 kết hợp ánh sáng viền nhẹ giúp chủ thể bật hẳn khỏi khung hình.",
        "prompt_base": "Increase optical subject separation dramatically while keeping the scene authentic: gently soften background depth of field like an 85mm f/1.2 prime lens, subtly lower distracting background brightness and clutter contrast, add crisp micro-contrast and a soft natural rim light along the subject's shoulders and hair.",
        "default_fidelity": "high",
        "filter_profile": "subject_pop",
        "accent_from": "#22D3EE",
        "accent_to": "#162032",
        "sort_order": 4,
    },
    {
        "id": "portrait-environmental-wide",
        "category": "portrait",
        "name": "Người toàn cảnh (Editorial 35mm)",
        "subtitle": "Toàn thân + bối cảnh · 35mm f/1.8 · Bố cục tạp chí",
        "description": "Tối ưu cho ảnh chụp người toàn thân cùng không gian kiến trúc hoặc thiên nhiên: giữ nguyên tỷ lệ cơ thể và bối cảnh, hòa quyện ánh sáng điện ảnh 35mm.",
        "prompt_base": "Transform into a magazine-grade full-body environmental portrait shot on a 35mm f/1.8 Leica lens: preserve exact full-body proportions, posture, clothing drape, and surrounding architectural or landscape geometry, harmonize natural directional light across both person and scenery with crisp subject clarity and balanced atmospheric depth.",
        "default_fidelity": "high",
        "filter_profile": "environmental_wide",
        "accent_from": "#38BDF8",
        "accent_to": "#263238",
        "sort_order": 5,
    },
    {
        "id": "portrait-kodak-portra",
        "category": "portrait",
        "name": "90s Kodak Portra Film",
        "subtitle": "Màu phim ấm · Bokeh 85mm f/1.4",
        "description": "Màu phim ấm áp, hạt phim nhẹ, ánh sáng hoàng hôn tự nhiên, xóa phông 85mm f/1.4.",
        "prompt_base": "Grade into authentic 1990s Kodak Portra 400 analog film portrait with warm golden-hour side light, creamy lifted film shadows, subtle organic silver halide grain, shallow 85mm f/1.4 depth of field, and natural warm skin tones.",
        "default_fidelity": "high",
        "filter_profile": "kodak_portra",
        "accent_from": "#F59E0B",
        "accent_to": "#432818",
        "sort_order": 6,
    },
    {
        "id": "portrait-cyberpunk-neon",
        "category": "portrait",
        "name": "Cyberpunk Neon Night",
        "subtitle": "Ánh sáng viền xanh-đỏ · Phố đêm mưa",
        "description": "Ánh sáng viền xanh-đỏ tương phản cao, bối cảnh phố đêm mưa phản chiếu, giữ nét mặt gốc.",
        "prompt_base": "Relight into a cinematic cyberpunk midnight portrait with electric cyan key rim light and magenta accent rim light, rain-slicked city bokeh reflections behind the subject, rich deep shadows, shot on 50mm f/1.4.",
        "default_fidelity": "balanced",
        "filter_profile": "cyberpunk_neon",
        "accent_from": "#22D3EE",
        "accent_to": "#7E1D5D",
        "sort_order": 7,
    },
    {
        "id": "portrait-fine-art-oil",
        "category": "portrait",
        "name": "Fine Art Oil Painting",
        "subtitle": "Sơn dầu cổ điển · Bảo toàn thần thái",
        "description": "Chuyển chất liệu tranh sơn dầu cổ điển, giữ thần thái và tỷ lệ gương mặt.",
        "prompt_base": "Render as a museum classical oil painting portrait with visible oil brushwork and subtle linen canvas texture, warm Rembrandt chiaroscuro lighting, rich ochre and umber palette, preserving exact facial likeness.",
        "default_fidelity": "balanced",
        "filter_profile": "fine_art_oil",
        "accent_from": "#D97706",
        "accent_to": "#291D16",
        "sort_order": 8,
    },
    # 2. Đường phố (street) — 5 templates
    {
        "id": "street-clear-daylight",
        "category": "street",
        "name": "Phố sáng trong trẻo (Fuji Pro 400H)",
        "subtitle": "Nắng nhẹ trong vắt · Xanh bạc hà · Bóng mở sạch",
        "description": "Màu ảnh đường phố trong trẻo kiểu Fujifilm Nhật Bản: bầu trời và mảng kính xanh dịu, bóng đổ trong sạch, nắng ban ngày nhẹ nhàng.",
        "prompt_base": "Grade into Japanese clear daylight street photography inspired by Fujifilm Pro 400H: clean luminous cyan-mint skies and glass tones, lifted transparent shadows, crisp natural sunlight without harsh clipping, shot on 35mm f/2 lens.",
        "default_fidelity": "high",
        "filter_profile": "clear_daylight_street",
        "accent_from": "#67E8F9",
        "accent_to": "#164E63",
        "sort_order": 9,
    },
    {
        "id": "street-subject-pop",
        "category": "street",
        "name": "Nổi bật chủ thể phố (35mm Isolation)",
        "subtitle": "Dịu nền đô thị · Nổi bật nhân vật giữa dòng người",
        "description": "Tiết chế độ rực và độ rối của phông nền đường phố, tăng độ trong trẻo và điểm sáng lên chủ thể chính để ảnh đường phố có điểm nhấn ngay lập tức.",
        "prompt_base": "Create strong visual subject isolation in a street scene: gently subdue cluttered background signage saturation and brightness, introduce subtle 35mm f/1.4 optical falloff behind the primary subject, and sculpt natural directional light onto the main subject so they stand out cleanly.",
        "default_fidelity": "high",
        "filter_profile": "street_subject_pop",
        "accent_from": "#F5A623",
        "accent_to": "#1E293B",
        "sort_order": 10,
    },
    {
        "id": "street-tokyo-rainy",
        "category": "street",
        "name": "Tokyo Rainy Midnight",
        "subtitle": "Teal & Orange · Mặt đường ướt phản chiếu",
        "description": "Phản chiếu đèn neon trên mặt đường ướt, tông màu điện ảnh Teal & Orange.",
        "prompt_base": "Transform into Tokyo rainy midnight street photography with glowing neon reflections across wet asphalt, atmospheric mist, cinematic teal shadows and warm amber highlights, shot on 35mm f/1.8.",
        "default_fidelity": "balanced",
        "filter_profile": "tokyo_rainy",
        "accent_from": "#06B6D4",
        "accent_to": "#EA580C",
        "sort_order": 11,
    },
    {
        "id": "street-monochrome-story",
        "category": "street",
        "name": "Monochrome Street Story",
        "subtitle": "Đen trắng Leica M · Tương phản sâu",
        "description": "Đen trắng tương phản cao kiểu Henri Cartier-Bresson, nhấn mạnh ánh sáng và bóng đổ.",
        "prompt_base": "Convert into timeless high-contrast Leica Monochrom street photography inspired by Henri Cartier-Bresson, deep velvet blacks, luminous silver highlights, decisive geometry of light and shadow, fine Tri-X 400 grain.",
        "default_fidelity": "high",
        "filter_profile": "monochrome_street",
        "accent_from": "#E4E4E7",
        "accent_to": "#18181B",
        "sort_order": 12,
    },
    {
        "id": "street-golden-hour",
        "category": "street",
        "name": "Golden Hour Paris / Hanoi",
        "subtitle": "Nắng xiên chiều ấm · Chiều sâu điện ảnh",
        "description": "Nắng xiên chiều ấm áp, chiều sâu không gian, giữ nguyên kiến trúc và dòng người chính.",
        "prompt_base": "Relight with low slanted golden-hour afternoon sunlight reminiscent of Paris and Hanoi old quarter, long warm architectural shadows, rich atmospheric depth, preserving original buildings and pedestrians.",
        "default_fidelity": "high",
        "filter_profile": "golden_street",
        "accent_from": "#FBBF24",
        "accent_to": "#523217",
        "sort_order": 13,
    },
    # 3. Hoa cỏ (botanical) — 3 templates
    {
        "id": "botanical-morning-dew",
        "category": "botanical",
        "name": "Ethereal Morning Dew",
        "subtitle": "Sương sớm ngược sáng · Bokeh mơ màng",
        "description": "Sương sớm long lanh, ánh sáng ngược xuyên cánh hoa, bokeh mềm mịn như mơ.",
        "prompt_base": "Enhance into ethereal macro botanical photography with soft morning backlight illuminating translucent petals, subtle glistening dew highlights, airy pastel tones, and creamy optical macro bokeh.",
        "default_fidelity": "balanced",
        "filter_profile": "morning_dew",
        "accent_from": "#34D399",
        "accent_to": "#0F3D3E",
        "sort_order": 14,
    },
    {
        "id": "botanical-dark-moody",
        "category": "botanical",
        "name": "Dark Moody Botanical",
        "subtitle": "Tĩnh vật Hà Lan · Nổi bật gân lá",
        "description": "Nền tối trầm mặc kiểu tranh tĩnh vật Hà Lan, làm nổi bật sắc độ và gân lá/cánh hoa.",
        "prompt_base": "Transform into dark moody Dutch Golden Age botanical still life photography with deep obsidian background falloff, directional softbox side-lighting revealing fine petal veins and lush emerald foliage.",
        "default_fidelity": "high",
        "filter_profile": "dark_botanical",
        "accent_from": "#10B981",
        "accent_to": "#141A18",
        "sort_order": 15,
    },
    {
        "id": "botanical-watercolor",
        "category": "botanical",
        "name": "Watercolor Botanical Sketch",
        "subtitle": "Màu nước nghệ thuật · Giấy mỹ thuật",
        "description": "Phong cách màu nước nghệ thuật trên nền giấy mỹ thuật có vân.",
        "prompt_base": "Transform into a refined botanical watercolor painting and fine ink illustration on cold-press textured cotton paper with translucent pigment washes while keeping original flower anatomy.",
        "default_fidelity": "creative",
        "filter_profile": "watercolor_sketch",
        "accent_from": "#F472B6",
        "accent_to": "#3B2840",
        "sort_order": 16,
    },
    # 4. Động vật (wildlife) — 3 templates
    {
        "id": "wildlife-natgeo",
        "category": "wildlife",
        "name": "National Geographic Wildlife",
        "subtitle": "Siêu nét lông · Telephoto 400mm f/2.8",
        "description": "Độ nét lông cực cao, ánh sáng tự nhiên hoang dã, tách nền mượt mà.",
        "prompt_base": "Elevate into National Geographic wildlife telephoto photography shot on 400mm f/2.8 lens with crisp fur and feather micro-contrast, clear catchlights in the eyes, authentic natural wilderness color, and smooth background isolation.",
        "default_fidelity": "high",
        "filter_profile": "natgeo_wildlife",
        "accent_from": "#FACC15",
        "accent_to": "#1C291B",
        "sort_order": 17,
    },
    {
        "id": "wildlife-royal-pet",
        "category": "wildlife",
        "name": "Royal Pet Portrait",
        "subtitle": "Chân dung quý tộc · Studio ấm áp",
        "description": "Chân dung thú cưng phong cách quý tộc cổ điển, ánh sáng studio ấm áp.",
        "prompt_base": "Relight into a regal classic studio pet portrait with warm velvety Rembrandt museum lighting, deep rich mahogany-charcoal studio background, luminous eye catchlights, and crisp coat texture.",
        "default_fidelity": "balanced",
        "filter_profile": "royal_pet",
        "accent_from": "#F59E0B",
        "accent_to": "#3B1D14",
        "sort_order": 18,
    },
    {
        "id": "wildlife-forest-sunlight",
        "category": "wildlife",
        "name": "Dreamy Forest Sunlight",
        "subtitle": "Tia nắng xuyên rừng · God rays",
        "description": "Tia nắng xuyên tán rừng (god rays), giữ nguyên biểu cảm và bộ lông của chủ thể.",
        "prompt_base": "Bathe the scene in enchanting morning forest sunlight with soft volumetric god rays piercing canopy mist, warm rim lighting on fur edges, and natural balanced woodland color.",
        "default_fidelity": "balanced",
        "filter_profile": "forest_sunlight",
        "accent_from": "#84CC16",
        "accent_to": "#1B2E1E",
        "sort_order": 19,
    },
    # 5. Đồ ăn (food) — 4 templates
    {
        "id": "food-japanese-airy",
        "category": "food",
        "name": "Ẩm thực trong trẻo (Kyoto Cafe)",
        "subtitle": "Ánh sáng cửa sổ 45° · Sạch sáng · Tôn kết cấu món",
        "description": "Phong cách chụp đồ ăn sáng trong kiểu tạp chí ẩm thực Kyoto: ánh sáng bên mềm không bóng gắt, nền sạch thoáng, món ăn tươi ngon chân thực.",
        "prompt_base": "Transform into bright airy Japanese cafe editorial food photography: soft shadowless natural window side-lighting at 45 degrees, clean cool-ivory highlights with lifted shadows, crisp micro-contrast on food textures, fresh vibrant natural ingredient colors, shot on 50mm f/2 lens.",
        "default_fidelity": "high",
        "filter_profile": "food_airy",
        "accent_from": "#FDE68A",
        "accent_to": "#3F3A2C",
        "sort_order": 20,
    },
    {
        "id": "food-michelin-dark",
        "category": "food",
        "name": "Michelin Dark Moody Dining",
        "subtitle": "Nền tối sang trọng · Ánh sáng điểm · Đậm vị",
        "description": "Ánh sáng điểm nghệ thuật trên nền bàn tối trầm kiểu nhà hàng Michelin, làm nổi bật lớp sốt óng ánh và kết cấu món ăn đầy cuốn hút.",
        "prompt_base": "Relight into dark moody Michelin fine-dining editorial food photography: directional sculpted spotlight highlighting glossy sauces, sear marks, and garnishes while gently darkening surrounding table shadows, rich caramelized warmth, shallow 85mm f/2 depth of field.",
        "default_fidelity": "high",
        "filter_profile": "food_michelin_dark",
        "accent_from": "#F59E0B",
        "accent_to": "#1C1410",
        "sort_order": 21,
    },
    {
        "id": "food-golden-brunch",
        "category": "food",
        "name": "Brunch & Café Nắng Sớm",
        "subtitle": "Nắng xiên ấm áp · Màu tươi ngon · Bánh & đồ uống",
        "description": "Tia nắng sáng ấm chiếu xiên qua mặt bàn café, tôn độ giòn của bánh, độ óng ánh của ly nước và cảm giác ngon miệng tức thì.",
        "prompt_base": "Enhance into sunlit morning cafe brunch editorial photography with warm slanted golden window light, sparkling highlights on glassware and beverages, rich appetizing warm tones on pastries and dishes, clean natural crispness on 50mm f/1.8.",
        "default_fidelity": "high",
        "filter_profile": "food_golden_brunch",
        "accent_from": "#FB923C",
        "accent_to": "#431E0E",
        "sort_order": 22,
    },
    {
        "id": "food-izakaya-steam",
        "category": "food",
        "name": "Món nóng & Khói bốc (Ramen / Grill)",
        "subtitle": "Hơi nóng chân thực · Sốt bóng · Bắt mắt",
        "description": "Dành cho món nướng, lẩu, phở, ramen: nhấn mạnh độ bóng hấp dẫn của nước dùng/sốt, ánh đèn ấm cúng và làn hơi nóng tự nhiên bốc lên.",
        "prompt_base": "Transform into mouthwatering warm culinary close-up photography of a freshly served hot dish: warm tungsten restaurant key light, appetizing specular sheen on broth or grilled glaze, delicate backlit wisps of natural rising steam, crisp texture focus on 50mm f/1.8.",
        "default_fidelity": "balanced",
        "filter_profile": "food_izakaya_steam",
        "accent_from": "#EF4444",
        "accent_to": "#3B1510",
        "sort_order": 23,
    },
]


class PhotoRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def seed_templates(self) -> None:
        existing_rows = (await self.db.execute(select(ArtTemplate))).scalars().all()
        existing_by_id = {row.id: row for row in existing_rows}

        changed = False
        for tpl in SEED_TEMPLATES:
            existing = existing_by_id.get(tpl["id"])
            if existing is None:
                self.db.add(ArtTemplate(**tpl))
                changed = True
            else:
                # Keep prompt_base & sort_order upgraded with latest 2026 pipeline definitions
                if (
                    existing.prompt_base != tpl["prompt_base"]
                    or existing.sort_order != tpl["sort_order"]
                    or existing.description != tpl["description"]
                ):
                    existing.prompt_base = tpl["prompt_base"]
                    existing.sort_order = tpl["sort_order"]
                    existing.description = tpl["description"]
                    existing.subtitle = tpl["subtitle"]
                    changed = True

        if changed:
            await self.db.commit()

    async def list_templates(self, category: str | None = None) -> list[ArtTemplate]:
        stmt = select(ArtTemplate).order_by(ArtTemplate.sort_order.asc())
        if category:
            stmt = stmt.where(ArtTemplate.category == category)
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def get_template(self, template_id: str) -> ArtTemplate | None:
        result = await self.db.execute(select(ArtTemplate).where(ArtTemplate.id == template_id))
        return result.scalar_one_or_none()

    async def create_batch_job(self, job: BatchJob) -> BatchJob:
        self.db.add(job)
        await self.db.commit()
        await self.db.refresh(job)
        return job

    async def get_batch_job(self, batch_id: str) -> BatchJob | None:
        stmt = (
            select(BatchJob)
            .where(BatchJob.id == batch_id)
            .options(selectinload(BatchJob.items))
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def list_batch_jobs(self, limit: int = 20) -> list[BatchJob]:
        stmt = (
            select(BatchJob)
            .options(selectinload(BatchJob.items))
            .order_by(BatchJob.created_at.desc())
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def get_photo_item(self, photo_id: str) -> PhotoItem | None:
        result = await self.db.execute(select(PhotoItem).where(PhotoItem.id == photo_id))
        return result.scalar_one_or_none()

    async def list_completed_photos(self, limit: int = 60) -> list[PhotoItem]:
        stmt = (
            select(PhotoItem)
            .where(PhotoItem.status == "completed")
            .order_by(PhotoItem.updated_at.desc())
            .limit(limit)
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def delete_photo_item(self, photo_id: str) -> bool:
        item = await self.get_photo_item(photo_id)
        if item is None:
            return False

        batch_id = item.batch_id
        _safe_unlink(item.original_path)
        _safe_unlink(item.output_path)

        await self.db.delete(item)
        await self.db.flush()

        # Recalculate parent batch counts or remove empty batch
        job = await self.get_batch_job(batch_id)
        if job is not None:
            remaining = [p for p in job.items if p.id != photo_id]
            if len(remaining) == 0:
                await self.db.delete(job)
            else:
                job.total_count = len(remaining)
                job.completed_count = sum(1 for p in remaining if p.status == "completed")
                job.failed_count = sum(1 for p in remaining if p.status == "failed")

        await self.db.commit()
        return True

    async def delete_batch_job(self, batch_id: str) -> bool:
        job = await self.get_batch_job(batch_id)
        if job is None:
            return False

        for item in job.items:
            _safe_unlink(item.original_path)
            _safe_unlink(item.output_path)

        await self.db.delete(job)
        await self.db.commit()
        return True

    async def clear_all_batches(self) -> int:
        jobs = await self.list_batch_jobs(limit=500)
        count = len(jobs)
        for job in jobs:
            for item in job.items:
                _safe_unlink(item.original_path)
                _safe_unlink(item.output_path)
            await self.db.delete(job)
        await self.db.commit()
        return count
