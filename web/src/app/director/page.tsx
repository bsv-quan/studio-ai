"use client";

import {
  AlertTriangle,
  Aperture,
  Camera,
  CheckCircle2,
  ChevronDown,
  Compass,
  Crosshair,
  Eye,
  Focus,
  Grid3X3,
  ImagePlus,
  Layers,
  Loader2,
  Moon,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
  User,
  Users,
  X,
  ZoomIn,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import type {
  DirectorAnalyzePayload,
  DirectorAnalyzeResponseDTO,
  DirectorCritiqueResponseDTO,
  DirectorSubjectCount,
  DirectorVibe,
  ReferencePhotoDTO,
} from "@/models/director.model";
import { apiClient, resolveMediaUrl } from "@/services/api-client";
import { PoseSilhouetteOverlay } from "@/views/director/PoseSilhouetteOverlay";
import { TopDownMapCard } from "@/views/director/TopDownMapCard";
import { TopHeader } from "@/views/layout/TopHeader";

const VIBE_OPTIONS: { id: DirectorVibe; label: string; desc: string }[] = [
  { id: "editorial", label: "Editorial Tạp chí", desc: "Thanh lịch, bố cục chuẩn tạp chí, ánh sáng khối" },
  { id: "natural", label: "Tự nhiên / Hàn Quốc", desc: "Nhẹ nhàng, trong trẻo, biểu cảm đời thường" },
  { id: "poetic", label: "Nàng thơ / Film", desc: "Mềm mại, thơ mộng, ánh sáng dịu ấm áp" },
  { id: "street", label: "Street Style", desc: "Phóng khoáng, góc thấp tôn dáng, giàu năng lượng" },
  { id: "moody", label: "Moody Điện ảnh", desc: "Tương phản sâu, giàu cảm xúc, đậm chất phim" },
];

export default function DirectorPage() {
  const sceneInputRef = useRef<HTMLInputElement | null>(null);
  const critiqueInputRef = useRef<HTMLInputElement | null>(null);

  // Scene image state
  const [sceneFile, setSceneFile] = useState<File | null>(null);
  const [scenePreviewUrl, setScenePreviewUrl] = useState<string | null>(null);

  // Context state
  const [subjectCount, setSubjectCount] = useState<DirectorSubjectCount>("solo");
  const [vibe, setVibe] = useState<DirectorVibe>("editorial");
  const [sceneHint, setSceneHint] = useState<string>("");

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [result, setResult] = useState<DirectorAnalyzeResponseDTO | null>(null);
  const [activePlanIndex, setActivePlanIndex] = useState(0);

  // Overlay toggles
  const [showPose, setShowPose] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showLight, setShowLight] = useState(true);

  // Right panel tab (Pose default, Photographer second)
  const [inspectorTab, setInspectorTab] = useState<"pose" | "photographer">("pose");

  // Lightbox preview for generated pose photo
  const [lightboxPhoto, setLightboxPhoto] = useState<ReferencePhotoDTO | null>(null);
  const [mobileContextOpen, setMobileContextOpen] = useState(false);

  useEffect(() => {
    if (!lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxPhoto(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxPhoto]);

  // Post-shot critique state
  const [isCritiquing, setIsCritiquing] = useState(false);
  const [critique, setCritique] = useState<DirectorCritiqueResponseDTO | null>(null);
  const [critiquePreviewUrl, setCritiquePreviewUrl] = useState<string | null>(null);

  const activePlan = result?.shot_plans[activePlanIndex] ?? null;

  const handleSelectScene = useCallback((file: File | null) => {
    if (!file) return;
    setSceneFile(file);
    setScenePreviewUrl(URL.createObjectURL(file));
    setAnalyzeError(null);
    setCritique(null);
  }, []);

  const handleAnalyze = async () => {
    if (!sceneFile) {
      setAnalyzeError("Vui lòng tải lên hoặc chụp 1 ảnh bối cảnh trước.");
      return;
    }
    setIsAnalyzing(true);
    setAnalyzeError(null);
    try {
      const payload: DirectorAnalyzePayload = {
        gear: {
          device_type: "camera",
          camera_model: "Mirrorless / DSLR",
          lens_focal_mm: 50,
          lens_max_aperture: 1.8,
          use_flash: false,
        },
        context: {
          subject_count: subjectCount,
          subject_gender: "female",
          vibe,
          shot_goal: "shallow_dof",
          framing: "half_body",
          props: [],
          scene_hint: sceneHint,
        },
        language: "vi",
      };
      const data = await apiClient.analyzeDirectorScene({
        image: sceneFile,
        payload,
        filename: sceneFile.name,
      });
      setResult(data);
      setActivePlanIndex(0);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : "Không thể kết nối máy chủ phân tích.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCritiqueUpload = async (file: File | null) => {
    if (!file) return;
    setCritiquePreviewUrl(URL.createObjectURL(file));
    setIsCritiquing(true);
    try {
      const data = await apiClient.critiqueDirectorShot({
        image: file,
        planTitle: activePlan?.title,
        filename: file.name,
      });
      setCritique(data);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : "Không thể chấm điểm ảnh.");
    } finally {
      setIsCritiquing(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#0B0C0E] text-[#F8FAFC] flex flex-col">
      <TopHeader />

      {/* Main 3-Column Studio Dashboard (wider right inspector for large Pose Previews) */}
      <main className="flex-1 grid grid-cols-1 xl:grid-cols-[290px_1fr_420px] gap-0 border-t border-[#1E222B]">
        {/* LEFT COLUMN: Input, Gear Profile & Context Chips */}
        <aside className="border-b xl:border-b-0 xl:border-r border-[#1E222B] bg-[#0F1116] p-4 space-y-5 overflow-y-auto">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-[#F5A623]" aria-hidden="true" />
              <h1 className="text-sm font-bold tracking-tight text-[#F8FAFC]">AI Shot Director</h1>
            </div>
            <p className="text-xs text-[#94A3B8]">
              Gửi 1 ảnh bối cảnh — AI gợi ý tạo dáng cho Mẫu & thông số chuẩn cho Photographer.
            </p>
          </div>

          {/* Scene Upload Box */}
          <div>
            <input
              ref={sceneInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleSelectScene(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => sceneInputRef.current?.click()}
              className="w-full rounded-xl border border-dashed border-[#31394A] bg-[#13161C] hover:border-[#F5A623]/70 hover:bg-[#171B23] transition-colors p-3.5 text-left cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1E222B] text-[#F5A623] group-hover:bg-[#F5A623]/15">
                  <ImagePlus className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F8FAFC] truncate">
                    {sceneFile ? sceneFile.name : "Tải lên / Chụp ảnh bối cảnh"}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    Hỗ trợ JPG, PNG, WEBP, HEIC (đọc EXIF tự động)
                  </p>
                </div>
              </div>
            </button>
          </div>

          {/* Context Chips (Collapsible on Mobile, always open on Desktop xl+) */}
          <section className="space-y-3">
            <button
              type="button"
              onClick={() => setMobileContextOpen((v) => !v)}
              aria-expanded={mobileContextOpen}
              className="w-full xl:pointer-events-none flex items-center justify-between rounded-lg xl:rounded-none border border-[#242832] xl:border-0 bg-[#13161C] xl:bg-transparent px-3 py-2.5 xl:p-0 text-left cursor-pointer xl:cursor-default min-h-[44px] xl:min-h-0"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                Ngữ cảnh & Chủ thể
              </span>
              <span className="xl:hidden inline-flex items-center gap-1.5 text-[11px] text-[#22D3EE] font-medium">
                <span>{VIBE_OPTIONS.find((o) => o.id === vibe)?.label}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${mobileContextOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </span>
            </button>

            <div className={`${mobileContextOpen ? "block" : "hidden"} xl:block space-y-3`}>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "solo" as const, label: "1 người", icon: User },
                  { id: "couple" as const, label: "Cặp đôi", icon: Users },
                  { id: "group" as const, label: "Nhóm", icon: Users },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSubjectCount(id)}
                  className={`flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    subjectCount === id
                      ? "border-[#22D3EE] bg-[#22D3EE]/12 text-[#22D3EE]"
                      : "border-[#242832] bg-[#13161C] text-[#CBD5E1] hover:border-[#3F485A]"
                  }`}
                >
                  <Icon className="w-3 h-3" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-[#CBD5E1]">
                Phong cách chụp tham khảo
              </p>
              <div className="space-y-1.5">
                {VIBE_OPTIONS.map((opt) => {
                  const active = vibe === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setVibe(opt.id)}
                      className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[#22D3EE] bg-[#22D3EE]/12"
                          : "border-[#242832] bg-[#13161C] hover:border-[#3F485A]"
                      }`}
                    >
                      <p className={`text-xs font-semibold ${active ? "text-[#22D3EE]" : "text-[#F8FAFC]"}`}>
                        {opt.label}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="scene-hint-input" className="block mb-1.5 text-[11px] text-[#94A3B8]">
                Từ khóa bối cảnh (tìm ảnh mẫu sát nhất)
              </label>
              <input
                id="scene-hint-input"
                type="text"
                value={sceneHint}
                onChange={(e) => setSceneHint(e.target.value)}
                placeholder="VD: Cây thông Noel, quán cafe, cầu thang..."
                className="w-full rounded-lg border border-[#242832] bg-[#13161C] px-2.5 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
              />
            </div>
            </div>
          </section>

          {analyzeError && (
            <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">
              {analyzeError}
            </div>
          )}

          {/* Primary CTA */}
          <button
            type="button"
            disabled={isAnalyzing || !sceneFile}
            onClick={handleAnalyze}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#F5A623] hover:bg-[#F7B646] disabled:opacity-45 disabled:cursor-not-allowed text-[#0B0C0E] font-bold text-xs transition-colors cursor-pointer shadow-[0_0_20px_rgba(245,166,35,0.25)]"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Đang phân tích bối cảnh...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Phân tích & Gợi ý chụp</span>
              </>
            )}
          </button>
        </aside>

        {/* CENTER STAGE: Scene Canvas + Overlays + Plan Switcher + Critique */}
        <section className="flex flex-col bg-[#0B0C0E] p-4 gap-4 min-w-0">
          {/* Top Stage Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              {result ? (
                <>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-mono-tech ${
                      result.scene_analysis.exif_detected
                        ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#34D399]"
                        : "border-[#F5A623]/40 bg-[#F5A623]/10 text-[#F5A623]"
                    }`}
                  >
                    <Aperture className="w-3 h-3" aria-hidden="true" />
                    {result.scene_analysis.exif_detected
                      ? `EXIF · EV ${result.scene_analysis.measured_ev}`
                      : `Ước lượng · EV ${result.scene_analysis.measured_ev}`}
                  </span>
                  <span className="hidden sm:inline text-[11px] text-[#94A3B8] truncate max-w-[360px]">
                    {result.scene_analysis.environment}
                  </span>
                </>
              ) : (
                <span className="text-[#94A3B8]">Khung xem bối cảnh & lớp phủ AI</span>
              )}
            </div>

            {/* Overlay Toggles */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowPose((v) => !v)}
                aria-pressed={showPose}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  showPose
                    ? "border-[#22D3EE]/60 bg-[#22D3EE]/12 text-[#22D3EE]"
                    : "border-[#242832] bg-[#13161C] text-[#94A3B8]"
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pose</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGrid((v) => !v)}
                aria-pressed={showGrid}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  showGrid
                    ? "border-[#F8FAFC]/40 bg-[#1E222B] text-[#F8FAFC]"
                    : "border-[#242832] bg-[#13161C] text-[#94A3B8]"
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lưới 1/3</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLight((v) => !v)}
                aria-pressed={showLight}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  showLight
                    ? "border-[#F5A623]/60 bg-[#F5A623]/12 text-[#F5A623]"
                    : "border-[#242832] bg-[#13161C] text-[#94A3B8]"
                }`}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hướng sáng</span>
              </button>
            </div>
          </div>

          {/* Special Scenario Alert Banner */}
          {result && result.scene_analysis.special_scenario.code !== "balanced" && (
            <div className="rounded-xl border border-[#F5A623]/40 bg-[#F5A623]/8 p-3 flex items-start gap-3">
              {result.scene_analysis.special_scenario.code === "night_low_light" ? (
                <Moon className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="min-w-0 text-xs">
                <p className="font-semibold text-[#F5A623]">{result.scene_analysis.special_scenario.title}</p>
                <p className="text-[#CBD5E1] mt-0.5">{result.scene_analysis.special_scenario.summary}</p>
              </div>
            </div>
          )}

          {/* Scene Canvas Stage */}
          <div className="relative flex-1 min-h-[340px] max-h-[540px] rounded-2xl border border-[#1E222B] bg-[#07080A] overflow-hidden flex items-center justify-center p-2">
            {scenePreviewUrl ? (
              <div className="relative inline-flex max-h-[520px] max-w-full overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={scenePreviewUrl}
                  alt="Ảnh bối cảnh đã tải lên"
                  className="block max-h-[520px] w-auto max-w-full object-contain select-none"
                />
                {activePlan && result && (
                  <PoseSilhouetteOverlay
                    poseId={activePlan.pose_guide.pose_id}
                    overlay={activePlan.pose_guide.overlay}
                    showPose={showPose}
                    showGrid={showGrid}
                    showLight={showLight}
                    lightAngleDeg={activePlan.photographer_guide.positioning.top_down_map.light_angle_deg}
                    compositionRule={activePlan.photographer_guide.framing.composition_rule}
                  />
                )}
              </div>
            ) : (
              <div className="text-center p-8 max-w-sm">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#13161C] border border-[#242832] text-[#F5A623]">
                  <Camera className="w-6 h-6" aria-hidden="true" />
                </div>
                <p className="text-sm font-semibold text-[#F8FAFC]">Chưa có ảnh bối cảnh</p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Tải lên 1 tấm ảnh không gian bạn chuẩn bị chụp. AI sẽ vẽ dáng mẫu trực tiếp lên khung hình và tính thông số máy ảnh.
                </p>
                <button
                  type="button"
                  onClick={() => sceneInputRef.current?.click()}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#31394A] bg-[#13161C] hover:border-[#F5A623] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
                  <span>Chọn ảnh bối cảnh</span>
                </button>
              </div>
            )}
          </div>

          {/* 3 Shot Plan Switcher Cards */}
          {result && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {result.shot_plans.map((plan, idx) => {
                const active = idx === activePlanIndex;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setActivePlanIndex(idx)}
                    className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[#F5A623] bg-[#171A21]"
                        : "border-[#242832] bg-[#101218] hover:border-[#3A4356]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          active
                            ? "bg-[#F5A623] text-[#0B0C0E]"
                            : "bg-[#1E222B] text-[#94A3B8]"
                        }`}
                      >
                        {plan.tag}
                      </span>
                      <span className="font-mono-tech text-[11px] text-[#22D3EE]">
                        {plan.photographer_guide.exposure.aperture} · {plan.photographer_guide.exposure.shutter_speed}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#F8FAFC] line-clamp-2">{plan.title}</p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Post-Shot AI Critique Loop */}
          {result && (
            <div className="rounded-xl border border-[#242832] bg-[#101218] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold text-[#F8FAFC] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                    <span>Chấm điểm ảnh sau khi chụp (AI Critique)</span>
                  </h2>
                  <p className="text-[11px] text-[#94A3B8]">
                    Chụp thử 1 tấm rồi tải lên — AI chấm 4 tiêu chí & chỉ cách sửa ngay cho tấm tiếp theo.
                  </p>
                </div>
                <div>
                  <input
                    ref={critiqueInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleCritiqueUpload(e.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    disabled={isCritiquing}
                    onClick={() => critiqueInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#31394A] bg-[#161A22] hover:border-[#22D3EE] px-3 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors cursor-pointer"
                  >
                    {isCritiquing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#22D3EE]" aria-hidden="true" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                    )}
                    <span>Tải ảnh vừa chụp</span>
                  </button>
                </div>
              </div>

              {critique && (
                <div className="mt-3 pt-3 border-t border-[#1E222B] grid grid-cols-1 md:grid-cols-[120px_1fr] gap-3">
                  {critiquePreviewUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={critiquePreviewUrl}
                      alt="Ảnh vừa chụp để chấm điểm"
                      className="h-28 w-full object-cover rounded-lg border border-[#242832]"
                    />
                  )}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#F5A623]">{critique.verdict}</p>
                      {critique.ready_for_postprocess && (
                        <Link
                          href="/studio"
                          className="inline-flex items-center gap-1 rounded-md bg-[#10B981]/15 border border-[#10B981]/40 px-2.5 py-1 text-[11px] font-semibold text-[#34D399] hover:bg-[#10B981]/25"
                        >
                          <span>Chuyển sang Hậu kì Studio</span>
                        </Link>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {critique.axes.map((axis) => (
                        <div key={axis.name} className="rounded-lg bg-[#0B0C0E] border border-[#1E222B] p-2">
                          <p className="text-[10px] text-[#94A3B8] truncate">{axis.name}</p>
                          <p className="font-mono-tech text-sm font-bold text-[#F8FAFC]">{axis.score}/10</p>
                        </div>
                      ))}
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#CBD5E1]">
                      {critique.retake_actions.map((tip, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-[#22D3EE] font-bold">•</span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: Pose (Default) / Photographer Inspector */}
        <aside className="border-t xl:border-t-0 xl:border-l border-[#1E222B] bg-[#0F1116] p-4 flex flex-col gap-4 overflow-y-auto">
          {activePlan ? (
            <>
              {/* Inspector Tabs (Tạo dáng default, Photographer second) */}
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0B0C0E] p-1 border border-[#242832]" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={inspectorTab === "pose"}
                  onClick={() => setInspectorTab("pose")}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    inspectorTab === "pose"
                      ? "bg-[#1E222B] text-[#22D3EE]"
                      : "text-[#94A3B8] hover:text-[#F8FAFC]"
                  }`}
                >
                  <User className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tạo dáng (Mẫu)</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={inspectorTab === "photographer"}
                  onClick={() => setInspectorTab("photographer")}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    inspectorTab === "photographer"
                      ? "bg-[#1E222B] text-[#F5A623]"
                      : "text-[#94A3B8] hover:text-[#F8FAFC]"
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Photographer</span>
                </button>
              </div>

              {inspectorTab === "photographer" ? (
                <div className="space-y-3 text-xs">
                  <TopDownMapCard
                    map={activePlan.photographer_guide.positioning.top_down_map}
                    distanceMeters={activePlan.photographer_guide.positioning.distance_meters}
                    lightLabel={result?.scene_analysis.lighting.direction_label ?? ""}
                  />

                  <div className="rounded-xl border border-[#242832] bg-[#13161C] p-3 space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-[#F8FAFC]">
                      <Compass className="w-3.5 h-3.5 text-[#F5A623]" aria-hidden="true" />
                      <span>Vị trí đứng & Góc máy</span>
                    </div>
                    <p className="text-[#CBD5E1]">
                      <strong className="text-[#F8FAFC]">Chiều cao:</strong>{" "}
                      {activePlan.photographer_guide.positioning.camera_height_label} —{" "}
                      {activePlan.photographer_guide.positioning.camera_height_note}
                    </p>
                    <p className="text-[#CBD5E1]">
                      <strong className="text-[#F8FAFC]">Góc đứng:</strong>{" "}
                      {activePlan.photographer_guide.positioning.angle_note}
                    </p>
                    <p className="text-[#CBD5E1]">
                      <strong className="text-[#F8FAFC]">Bố cục:</strong>{" "}
                      {activePlan.photographer_guide.framing.composition_label}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#242832] bg-[#13161C] p-3 space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-[#F8FAFC]">
                      <Focus className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                      <span>Giải thích thông số</span>
                    </div>
                    <p className="text-[#CBD5E1]">
                      <span className="font-mono-tech text-[#F5A623] font-semibold">
                        {activePlan.photographer_guide.exposure.aperture}
                      </span>{" "}
                      — {activePlan.photographer_guide.exposure.aperture_reason}
                    </p>
                    <p className="text-[#CBD5E1]">
                      <span className="font-mono-tech text-[#F8FAFC] font-semibold">
                        {activePlan.photographer_guide.exposure.shutter_speed}
                      </span>{" "}
                      — {activePlan.photographer_guide.exposure.shutter_reason}
                    </p>
                    <p className="text-[#CBD5E1]">
                      <span className="font-mono-tech text-[#22D3EE] font-semibold">
                        ISO {activePlan.photographer_guide.exposure.iso}
                      </span>{" "}
                      — {activePlan.photographer_guide.exposure.iso_reason}
                    </p>
                    <p className="text-[#94A3B8] pt-1 border-t border-[#1E222B]">
                      Đo sáng: {activePlan.photographer_guide.exposure.metering_mode} · WB{" "}
                      {activePlan.photographer_guide.exposure.white_balance_k}K
                    </p>
                    {activePlan.photographer_guide.exposure.flash_note && (
                      <p className="rounded-lg bg-[#F5A623]/10 border border-[#F5A623]/30 p-2 text-[#F5A623]">
                        {activePlan.photographer_guide.exposure.flash_note}
                      </p>
                    )}
                  </div>

                  {/* Phone Equivalent Card */}
                  <div className="rounded-xl border border-[#242832] bg-[#0D0F14] p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold text-[#22D3EE]">
                        <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Quy đổi cho Điện thoại</span>
                      </span>
                      <span className="font-mono-tech text-[11px] text-[#F8FAFC]">
                        {activePlan.photographer_guide.phone_equivalent.lens} ·{" "}
                        {activePlan.photographer_guide.phone_equivalent.ev_slider}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#CBD5E1]">
                      Chế độ: {activePlan.photographer_guide.phone_equivalent.mode}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {activePlan.photographer_guide.phone_equivalent.tip}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="rounded-xl border border-[#22D3EE]/35 bg-[#22D3EE]/8 p-3.5 space-y-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#22D3EE] font-bold">
                        Dáng đề xuất
                      </p>
                      <p className="text-sm font-semibold text-[#F8FAFC] mt-0.5">
                        {activePlan.pose_guide.pose_label}
                      </p>
                    </div>
                    {activePlan.pose_guide.reference_photos && activePlan.pose_guide.reference_photos.length > 0 && (
                      <div className="space-y-2">
                        {activePlan.pose_guide.reference_photos.slice(0, 1).map((ref) => (
                          <button
                            key={`pose_demo_${ref.id}`}
                            type="button"
                            onClick={() => setLightboxPhoto(ref)}
                            aria-label={`Phóng to ${ref.title}`}
                            className="group relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#22D3EE]/35 bg-[#0B0C0E] hover:border-[#22D3EE] transition-all duration-200 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={resolveMediaUrl(ref.image_url)}
                              alt={ref.title}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <span className="absolute top-2.5 right-2.5 flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B0C0E]/75 backdrop-blur-xs border border-white/10 text-[#F8FAFC] group-hover:text-[#22D3EE] transition-colors">
                              <ZoomIn className="w-4 h-4" aria-hidden="true" />
                            </span>
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-3 pt-8">
                              <p className="text-xs font-semibold text-[#F8FAFC]">
                                {ref.title}
                              </p>
                              <p className="text-[11px] text-[#CBD5E1] mt-0.5 line-clamp-2">
                                {ref.pose_tip}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {(
                    [
                      { label: "Vị trí đứng", value: activePlan.pose_guide.micro_cues.position, icon: Crosshair },
                      { label: "Đặt tay & Đạo cụ", value: activePlan.pose_guide.micro_cues.hands, icon: Sparkles },
                      { label: "Dáng chân", value: activePlan.pose_guide.micro_cues.legs, icon: User },
                      { label: "Góc mặt & Ánh mắt", value: activePlan.pose_guide.micro_cues.head_and_gaze, icon: Eye },
                    ] as const
                  ).map(({ label, value, icon: Icon }) => (
                    <div key={label} className="rounded-xl border border-[#242832] bg-[#13161C] p-3">
                      <div className="flex items-center gap-1.5 font-semibold text-[#F8FAFC] mb-1">
                        <Icon className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                        <span>{label}</span>
                      </div>
                      <p className="text-[#CBD5E1] leading-relaxed">{value}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-[#94A3B8]">
              <Aperture className="w-8 h-8 text-[#31394A] mb-2" aria-hidden="true" />
              <p className="text-xs font-medium text-[#CBD5E1]">Chưa có dữ liệu phân tích</p>
              <p className="text-[11px] mt-1">
                Thông số khẩu độ, tốc độ màn trập, ISO, sơ đồ góc máy và hướng dẫn tạo dáng sẽ hiển thị tại đây.
              </p>
            </div>
          )}
        </aside>
      </main>

      {/* Fullscreen Lightbox Modal for Pose Preview (Desktop & Mobile friendly) */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.title}
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden rounded-2xl border border-[#2C3342] bg-[#0F1116] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#1E222B] px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F8FAFC] truncate">{lightboxPhoto.title}</p>
                <p className="text-xs text-[#94A3B8] truncate">{lightboxPhoto.pose_tip}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Đóng xem ảnh lớn"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#2C3342] bg-[#161A22] hover:border-[#F5A623] text-[#F8FAFC] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#07080A] flex items-center justify-center p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveMediaUrl(lightboxPhoto.image_url)}
                alt={lightboxPhoto.title}
                className="max-h-[76dvh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
