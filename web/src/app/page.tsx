"use client";

import {
  Aperture,
  ArrowRight,
  BookOpen,
  Camera,
  Images,
  Layers,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import React from "react";
import { BrandLogo } from "@/views/layout/BrandLogo";

interface FeatureModeCard {
  id: string;
  href: string;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  accentText: string;
  accentBg: string;
  accentBorder: string;
  accentGlow: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const FEATURE_MODES: FeatureModeCard[] = [
  {
    id: "studio",
    href: "/studio",
    badge: "Hậu kì & AI",
    title: "Edit ảnh Studio",
    subtitle: "Phòng tối chỉnh ảnh chuẩn Lightroom",
    description:
      "Chỉnh màu thời gian thực với Histogram RGB, LUT phim, Retouch chân dung, AI Brush xóa vật thể, làm nét ảnh và xử lý hàng loạt.",
    highlights: [
      "Easy Mode / Pro Studio / Photobooth",
      "Batch AI & đồng bộ thông số hàng loạt",
      "Xuất JPG / PNG / ZIP chất lượng cao",
    ],
    accentText: "text-[#F5A623]",
    accentBg: "bg-[#F5A623]/12",
    accentBorder: "hover:border-[#F5A623]/70",
    accentGlow: "group-hover:shadow-[0_0_32px_rgba(245,166,35,0.16)]",
    icon: SlidersHorizontal,
  },
  {
    id: "director",
    href: "/director",
    badge: "Trước lúc bấm máy",
    title: "AI Shot Director",
    subtitle: "Đạo diễn tạo dáng & thông số chụp",
    description:
      "Gửi 1 ảnh bối cảnh — AI vẽ lớp phủ dáng mẫu trực tiếp lên khung hình, tính Khẩu độ · Tốc độ · ISO chuẩn EXIF và chấm điểm ảnh sau chụp.",
    highlights: [
      "Lớp phủ Pose Silhouette + Lưới 1/3",
      "Sơ đồ vị trí đứng & Tam giác phơi sáng",
      "Tự động nhận diện Chụp đêm · Ngược sáng · Flash",
    ],
    accentText: "text-[#22D3EE]",
    accentBg: "bg-[#22D3EE]/12",
    accentBorder: "hover:border-[#22D3EE]/70",
    accentGlow: "group-hover:shadow-[0_0_32px_rgba(34,211,238,0.16)]",
    icon: Sparkles,
  },
  {
    id: "guide",
    href: "/guide",
    badge: "Kiến thức thực chiến",
    title: "Hướng dẫn chụp & chỉnh",
    subtitle: "Cẩm nang nhiếp ảnh & bố cục",
    description:
      "Kho hướng dẫn trực quan về góc máy, ánh sáng, kiểm soát khẩu độ — tốc độ — ISO và công thức phối màu cho từng thể loại ảnh.",
    highlights: [
      "Kỹ thuật chụp chân dung, đường phố, phong cảnh",
      "Minh họa trực quan từng góc máy & ánh sáng",
      "Mẹo xử lý tình huống khó ngoài thực tế",
    ],
    accentText: "text-[#34D399]",
    accentBg: "bg-[#10B981]/12",
    accentBorder: "hover:border-[#34D399]/70",
    accentGlow: "group-hover:shadow-[0_0_32px_rgba(52,211,153,0.16)]",
    icon: BookOpen,
  },
];

export default function HomeHubPage() {
  return (
    <div className="relative min-h-dvh bg-[#0B0C0E] text-[#F8FAFC] flex flex-col overflow-x-hidden">
      {/* Subtle Studio Ambient Lighting */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[420px] w-[780px] rounded-full bg-[#F5A623]/[0.06] blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-[320px] w-[480px] rounded-full bg-[#22D3EE]/[0.05] blur-[120px]" />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-10 w-full border-b border-[#1E222B]/80 bg-[#0B0C0E]/80 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo />
          <Link
            href="/gallery"
            className="inline-flex items-center gap-2 rounded-lg border border-[#2C3342] bg-[#13161C] hover:border-[#3F485A] hover:bg-[#191D26] px-3.5 py-2 text-xs font-semibold text-[#E2E8F0] transition-colors cursor-pointer"
          >
            <Images className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
            <span>Thư viện ảnh</span>
          </Link>
        </div>
      </header>

      {/* Main Centered Hub */}
      <main className="relative z-10 flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-10 sm:py-16 flex flex-col justify-center">
        {/* Hero Intro */}
        <div className="max-w-2xl mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#2C3342] bg-[#13161C] px-3 py-1 text-[11px] font-mono-tech text-[#CBD5E1] mb-4">
            <Aperture className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
            <span>STUDIO AI WORKSPACE · CHỌN CHẾ ĐỘ LÀM VIỆC</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F8FAFC] leading-[1.15]">
            Trọn bộ quy trình nhiếp ảnh,{" "}
            <span className="text-[#F5A623]">từ lúc bấm máy đến hậu kì.</span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#94A3B8] leading-relaxed">
            Chọn một không gian làm việc tập trung bên dưới. Khi muốn chuyển sang tính năng khác,
            chỉ cần bấm <strong className="text-[#E2E8F0]">Thoát</strong> trên thanh công cụ để quay về màn hình này.
          </p>
        </div>

        {/* 3-Column Feature Mode Cards */}
        <section
          aria-label="Chọn tính năng"
          className="grid grid-cols-1 md:grid-cols-3 gap-5"
        >
          {FEATURE_MODES.map((mode) => {
            const Icon = mode.icon;
            return (
              <Link
                key={mode.id}
                href={mode.href}
                className={`group relative flex flex-col justify-between rounded-2xl border border-[#242832] bg-[#111319]/95 p-6 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A623] ${mode.accentBorder} ${mode.accentGlow}`}
              >
                <div>
                  {/* Card Top Row */}
                  <div className="flex items-center justify-between gap-3 mb-5">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl border border-white/5 ${mode.accentBg} ${mode.accentText}`}
                    >
                      <Icon className="w-6 h-6" aria-hidden={true} />
                    </div>
                    <span className="rounded-full border border-[#242832] bg-[#0B0C0E] px-2.5 py-1 text-[11px] font-mono-tech text-[#94A3B8]">
                      {mode.badge}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <h2 className="text-xl font-bold tracking-tight text-[#F8FAFC] group-hover:text-white">
                    {mode.title}
                  </h2>
                  <p className={`mt-0.5 text-xs font-semibold ${mode.accentText}`}>
                    {mode.subtitle}
                  </p>
                  <p className="mt-3 text-xs sm:text-[13px] text-[#94A3B8] leading-relaxed">
                    {mode.description}
                  </p>

                  {/* Highlights */}
                  <ul className="mt-5 space-y-2 border-t border-[#1E222B] pt-4">
                    {mode.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs text-[#CBD5E1]"
                      >
                        <span
                          className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${mode.accentText.replace("text-", "bg-")}`}
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Card Footer CTA */}
                <div className="mt-6 pt-4 border-t border-[#1E222B] flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#E2E8F0] group-hover:text-white">
                    Mở {mode.title}
                  </span>
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#181C24] border border-[#2C3342] transition-transform duration-200 group-hover:translate-x-0.5 ${mode.accentText}`}
                  >
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Bottom Capability Strip */}
        <footer className="mt-10 pt-6 border-t border-[#1E222B]/80 flex flex-wrap items-center justify-between gap-4 text-[11px] text-[#94A3B8]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
              Đọc EXIF & tính EV chuẩn vật lý
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
              Dark Studio Mode · Tối ưu Desktop & Mobile
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
              Hỗ trợ cả OpenAI Live & Local Engine
            </span>
          </div>
          <span className="font-mono-tech text-[#64748B]">studio-ai · v2.0</span>
        </footer>
      </main>
    </div>
  );
}
