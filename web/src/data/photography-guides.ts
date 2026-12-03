import type { StaticImageData } from "next/image";

import bauTroiSaoImg from "@/assets/guide/photographer/bau_troi_sao.jpeg";
import bokehImg from "@/assets/guide/photographer/bokeh.jpeg";
import chanDungDemImg from "@/assets/guide/photographer/chan_dung_dem.jpeg";
import hoaCoImg from "@/assets/guide/photographer/hoa_co.jpeg";
import hoangHonImg from "@/assets/guide/photographer/hoang_hon.jpeg";
import phaoHoaImg from "@/assets/guide/photographer/phao_hoa.jpeg";
import phongCanhImg from "@/assets/guide/photographer/phong_canh.jpeg";
import vetMuaImg from "@/assets/guide/photographer/vet_mua.jpeg";

export type GuideCategory = "all" | "night" | "nature" | "creative";

export interface PhotographyGuideItem {
  id: string;
  title: string;
  category: Exclude<GuideCategory, "all">;
  categoryLabel: string;
  summary: string;
  highlights: string[];
  image: StaticImageData;
}

export const GUIDE_CATEGORIES: { id: GuideCategory; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "night", label: "Đêm & Phơi sáng" },
  { id: "nature", label: "Thiên nhiên" },
  { id: "creative", label: "Nghệ thuật" },
];

export const PHOTOGRAPHY_GUIDES: PhotographyGuideItem[] = [
  {
    id: "bau-troi-sao",
    title: "Chụp Bầu Trời Sao",
    category: "night",
    categoryLabel: "Đêm & Phơi sáng",
    summary: "Thiết lập tốc độ màn trập chậm, khẩu độ lớn và ISO cao ở chế độ M để thu trọn ánh sáng các vì sao.",
    highlights: ["15s – 30s", "ISO 1600–6400", "f/2.8 – f/3.5", "Chế độ M"],
    image: bauTroiSaoImg,
  },
  {
    id: "bokeh",
    title: "Chụp Bokeh",
    category: "creative",
    categoryLabel: "Nghệ thuật",
    summary: "Mở khẩu độ lớn kết hợp lấy nét thủ công để tạo hiệu ứng đốm sáng tròn trịa và lung linh.",
    highlights: ["1/30s – 1/60s", "ISO 100–200", "f/1.4 – f/5.6", "Lấy nét MF"],
    image: bokehImg,
  },
  {
    id: "chan-dung-dem",
    title: "Chụp Chân Dung Đêm",
    category: "night",
    categoryLabel: "Đêm & Phơi sáng",
    summary: "Cân bằng ánh sáng hậu cảnh ban đêm và chủ thể để ảnh chân dung sáng rõ, ít nhiễu hạt.",
    highlights: ["Chân dung", "Khẩu lớn", "Ánh sáng yếu"],
    image: chanDungDemImg,
  },
  {
    id: "hoa-co",
    title: "Chụp Hoa Cỏ",
    category: "nature",
    categoryLabel: "Thiên nhiên",
    summary: "Kiểm soát độ sâu trường ảnh để làm nổi bật chi tiết cánh hoa mềm mại trên nền xóa phông tự nhiên.",
    highlights: ["Cận cảnh", "Xóa phông", "Màu sắc tự nhiên"],
    image: hoaCoImg,
  },
  {
    id: "hoang-hon",
    title: "Chụp Hoàng Hôn",
    category: "nature",
    categoryLabel: "Thiên nhiên",
    summary: "Giữ trọn dải màu cam đỏ rực rỡ của bầu trời giờ vàng mà không bị cháy sáng hay bệt tối.",
    highlights: ["Giờ vàng", "Đo sáng", "Tông ấm"],
    image: hoangHonImg,
  },
  {
    id: "phao-hoa",
    title: "Chụp Pháo Hoa",
    category: "night",
    categoryLabel: "Đêm & Phơi sáng",
    summary: "Kỹ thuật phơi sáng dài với chân máy giúp ghi lại trọn vẹn vệt sáng pháo hoa bung nở sắc nét.",
    highlights: ["Phơi sáng dài", "ISO thấp", "Chế độ M"],
    image: phaoHoaImg,
  },
  {
    id: "phong-canh",
    title: "Chụp Phong Cảnh",
    category: "nature",
    categoryLabel: "Thiên nhiên",
    summary: "Khép khẩu độ hợp lý để đạt độ sắc nét sâu từ tiền cảnh đến hậu cảnh cho khung hình rộng lớn.",
    highlights: ["Khẩu nhỏ", "ISO thấp", "Nét toàn khung"],
    image: phongCanhImg,
  },
  {
    id: "vet-mua",
    title: "Chụp Vệt Mưa",
    category: "creative",
    categoryLabel: "Nghệ thuật",
    summary: "Điều chỉnh tốc độ màn trập linh hoạt để đóng băng giọt nước hoặc tạo vệt mưa rơi đầy cảm xúc.",
    highlights: ["Màn trập", "Chuyển động", "Ánh sáng ngược"],
    image: vetMuaImg,
  },
];
