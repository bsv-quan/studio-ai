export type CategoryType = "portrait" | "street" | "botanical" | "wildlife" | "food";

export type CategoryFilter = CategoryType | "all";

export type FidelityLevel = "high" | "balanced" | "creative";

export type FidelityFilter = FidelityLevel | "all";

export interface ArtTemplate {
  id: string;
  category: CategoryType;
  name: string;
  subtitle: string;
  description: string;
  prompt_base: string;
  default_fidelity: FidelityLevel;
  filter_profile: string;
  accent_from: string;
  accent_to: string;
  sort_order: number;
}

export interface PromptConfig {
  templateId: string;
  category: CategoryType;
  fidelity: FidelityLevel;
  customPrompt: string;
  autoSharpen: boolean;
  applyToAll: boolean;
}

export interface CategoryMeta {
  id: CategoryType;
  label: string;
  shortLabel: string;
  tagline: string;
  badgeColor: string;
}

export const CATEGORY_META: CategoryMeta[] = [
  {
    id: "portrait",
    label: "Chân dung",
    shortLabel: "Chân dung",
    tagline: "Studio, trong trẻo Nhật/Hàn, nổi bật chủ thể & toàn thân",
    badgeColor: "#F5A623",
  },
  {
    id: "street",
    label: "Đường phố",
    shortLabel: "Đường phố",
    tagline: "Phố trong trẻo, tách chủ thể, neon đêm mưa & Leica Mono",
    badgeColor: "#22D3EE",
  },
  {
    id: "botanical",
    label: "Hoa cỏ",
    shortLabel: "Hoa cỏ",
    tagline: "Sương sớm ngược sáng, tĩnh vật & màu nước",
    badgeColor: "#34D399",
  },
  {
    id: "wildlife",
    label: "Động vật",
    shortLabel: "Động vật",
    tagline: "Siêu nét lông NatGeo, quý tộc & tia nắng rừng",
    badgeColor: "#A3E635",
  },
  {
    id: "food",
    label: "Đồ ăn",
    shortLabel: "Đồ ăn",
    tagline: "Ẩm thực trong trẻo Kyoto, Michelin dark, brunch & món nóng",
    badgeColor: "#FB923C",
  },
];
