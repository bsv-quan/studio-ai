import type {
  BackgroundReplaceResponseDTO,
  BatchJobStatusDTO,
  BlurKindType,
  DeblurResponseDTO,
  DeblurScopeType,
  DetectedFaceDTO,
  FaceDetectResponseDTO,
  HealthStatusDTO,
  InpaintModeType,
  InpaintResponseDTO,
  PhotoReviewDTO,
  RetouchParams,
  RetouchResponseDTO,
  ReviewFocusType,
  ServerPhotoItemDTO,
} from "@/models/photo.model";
import type {
  DirectorAnalyzePayload,
  DirectorAnalyzeResponseDTO,
  DirectorCritiqueResponseDTO,
} from "@/models/director.model";
import type { ArtTemplate, CategoryType, FidelityLevel } from "@/models/template.model";

const API_BASE =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL) ||
  "http://localhost:8009";

export function resolveMediaUrl(relativeOrAbsoluteUrl: string | null | undefined): string {
  if (!relativeOrAbsoluteUrl) return "";
  if (
    relativeOrAbsoluteUrl.startsWith("http://") ||
    relativeOrAbsoluteUrl.startsWith("https://") ||
    relativeOrAbsoluteUrl.startsWith("data:") ||
    relativeOrAbsoluteUrl.startsWith("blob:")
  ) {
    return relativeOrAbsoluteUrl;
  }
  return `${API_BASE}${relativeOrAbsoluteUrl.startsWith("/") ? "" : "/"}${relativeOrAbsoluteUrl}`;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText);
    throw new Error(message || `HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export const apiClient = {
  getBaseUrl(): string {
    return API_BASE;
  },

  async checkHealth(): Promise<HealthStatusDTO> {
    return requestJson<HealthStatusDTO>("/api/health");
  },

  async listTemplates(category?: CategoryType): Promise<ArtTemplate[]> {
    const query = category ? `?category=${encodeURIComponent(category)}` : "";
    return requestJson<ArtTemplate[]>(`/api/templates${query}`);
  },

  async uploadAndProcessBatch(params: {
    files: File[];
    defaultTemplateId: string;
    fidelity: FidelityLevel;
    autoSharpen: boolean;
    customPrompt: string;
    templateMap?: Record<string, string>;
    batchName?: string;
  }): Promise<BatchJobStatusDTO> {
    const formData = new FormData();
    params.files.forEach((file) => {
      formData.append("files", file, file.name);
    });
    formData.append("default_template_id", params.defaultTemplateId);
    formData.append("fidelity", params.fidelity);
    formData.append("auto_sharpen", String(params.autoSharpen));
    formData.append("custom_prompt", params.customPrompt);
    formData.append("template_map_json", JSON.stringify(params.templateMap ?? {}));
    formData.append("batch_name", params.batchName ?? "studio-ai Batch");

    return requestJson<BatchJobStatusDTO>("/api/batch/upload-and-process", {
      method: "POST",
      body: formData,
    });
  },

  async getBatchStatus(batchId: string): Promise<BatchJobStatusDTO> {
    return requestJson<BatchJobStatusDTO>(`/api/batch/${encodeURIComponent(batchId)}`);
  },

  async listBatches(): Promise<BatchJobStatusDTO[]> {
    return requestJson<BatchJobStatusDTO[]>("/api/batch");
  },

  async listGalleryPhotos(): Promise<ServerPhotoItemDTO[]> {
    return requestJson<ServerPhotoItemDTO[]>("/api/photos");
  },

  async sharpenPhoto(
    photoId: string,
    options?: { strength?: number; radius?: number; clahe_clip?: number; denoise?: boolean }
  ): Promise<ServerPhotoItemDTO> {
    return requestJson<ServerPhotoItemDTO>(`/api/photos/${encodeURIComponent(photoId)}/sharpen`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        strength: options?.strength ?? 1.35,
        radius: options?.radius ?? 1.4,
        clahe_clip: options?.clahe_clip ?? 2.1,
        denoise: options?.denoise ?? false,
      }),
    });
  },

  getBatchZipUrl(batchId: string, format: "jpg" | "png" | "webp" = "jpg", quality = 95): string {
    return `${API_BASE}/api/batch/${encodeURIComponent(batchId)}/zip?format=${format}&quality=${quality}`;
  },

  async reviewPhoto(file: File, focus: ReviewFocusType): Promise<PhotoReviewDTO> {
    const formData = new FormData();
    formData.append("file", file, file.name);
    formData.append("focus", focus);
    return requestJson<PhotoReviewDTO>("/api/review", {
      method: "POST",
      body: formData,
    });
  },

  async deletePhoto(photoId: string): Promise<{ deleted: boolean; photo_id: string }> {
    return requestJson<{ deleted: boolean; photo_id: string }>(
      `/api/photos/${encodeURIComponent(photoId)}`,
      { method: "DELETE" }
    );
  },

  async deleteBatch(batchId: string): Promise<{ deleted: boolean; batch_id: string }> {
    return requestJson<{ deleted: boolean; batch_id: string }>(
      `/api/batch/${encodeURIComponent(batchId)}`,
      { method: "DELETE" }
    );
  },

  async clearAllBatches(): Promise<{ deleted: boolean; deleted_batches: number }> {
    return requestJson<{ deleted: boolean; deleted_batches: number }>("/api/batch", {
      method: "DELETE",
    });
  },

  async inpaintPhoto(params: {
    image: Blob;
    mask: Blob;
    mode: InpaintModeType;
    prompt: string;
    filename?: string;
  }): Promise<InpaintResponseDTO> {
    const formData = new FormData();
    formData.append("image", params.image, params.filename ?? "source.jpg");
    formData.append("mask", params.mask, "mask.png");
    formData.append("mode", params.mode);
    formData.append("prompt", params.prompt);
    return requestJson<InpaintResponseDTO>("/api/inpaint", {
      method: "POST",
      body: formData,
    });
  },

  async detectFaces(image: Blob, filename = "source.jpg"): Promise<FaceDetectResponseDTO> {
    const formData = new FormData();
    formData.append("file", image, filename);
    return requestJson<FaceDetectResponseDTO>("/api/retouch/detect", {
      method: "POST",
      body: formData,
    });
  },

  async applyRetouch(
    image: Blob,
    params: RetouchParams,
    filename = "source.jpg",
    faces?: DetectedFaceDTO[]
  ): Promise<RetouchResponseDTO> {
    const formData = new FormData();
    formData.append("file", image, filename);
    formData.append("skin_smooth", String(params.skinSmooth));
    formData.append("face_brighten", String(params.faceBrighten));
    formData.append("face_slim", String(params.faceSlim));
    formData.append("eye_enhance", String(params.eyeEnhance));
    formData.append("waist_slim", String(params.waistSlim));
    formData.append("arm_slim", String(params.armSlim));
    formData.append("leg_lengthen", String(params.legLengthen));
    formData.append("body_anchor_y", String(params.bodyAnchorY));
    formData.append("lip_tint", String(params.lipTint));
    formData.append("lip_color", params.lipColor);
    formData.append("blush", String(params.blush));
    formData.append("blush_color", params.blushColor);
    formData.append("eye_makeup", String(params.eyeMakeup));
    formData.append("contour_highlight", String(params.contourHighlight));
    formData.append("brow_define", String(params.browDefine));
    formData.append("brow_shape", params.browShape);
    formData.append("brow_color", params.browColor);
    formData.append("brow_thickness", String(params.browThickness));
    formData.append("brow_arch", String(params.browArch));
    if (faces && faces.length > 0) {
      formData.append("faces_json", JSON.stringify(faces));
    }
    return requestJson<RetouchResponseDTO>("/api/retouch/apply", {
      method: "POST",
      body: formData,
    });
  },

  async replaceBackground(params: {
    image: Blob;
    presetId: string;
    customPrompt: string;
    filename?: string;
  }): Promise<BackgroundReplaceResponseDTO> {
    const formData = new FormData();
    formData.append("file", params.image, params.filename ?? "source.jpg");
    formData.append("preset_id", params.presetId);
    formData.append("custom_prompt", params.customPrompt);
    return requestJson<BackgroundReplaceResponseDTO>("/api/background/replace", {
      method: "POST",
      body: formData,
    });
  },

  async deblurPhoto(params: {
    image: Blob;
    mask?: Blob | null;
    scope: DeblurScopeType;
    strength: number;
    blurType: BlurKindType;
    useAi: boolean;
    filename?: string;
  }): Promise<DeblurResponseDTO> {
    const formData = new FormData();
    formData.append("file", params.image, params.filename ?? "source.jpg");
    if (params.mask) {
      formData.append("mask", params.mask, "subject_mask.png");
    }
    formData.append("scope", params.scope);
    formData.append("strength", String(params.strength));
    formData.append("blur_type", params.blurType);
    formData.append("use_ai", String(params.useAi));
    return requestJson<DeblurResponseDTO>("/api/deblur", {
      method: "POST",
      body: formData,
    });
  },

  async analyzeDirectorScene(params: {
    image: File | Blob;
    payload: DirectorAnalyzePayload;
    filename?: string;
  }): Promise<DirectorAnalyzeResponseDTO> {
    const formData = new FormData();
    formData.append("image", params.image, params.filename ?? "scene.jpg");
    formData.append("payload", JSON.stringify(params.payload));
    return requestJson<DirectorAnalyzeResponseDTO>("/api/director/analyze", {
      method: "POST",
      body: formData,
    });
  },

  async critiqueDirectorShot(params: {
    image: File | Blob;
    planTitle?: string;
    filename?: string;
  }): Promise<DirectorCritiqueResponseDTO> {
    const formData = new FormData();
    formData.append("image", params.image, params.filename ?? "shot.jpg");
    if (params.planTitle) {
      formData.append("plan_title", params.planTitle);
    }
    return requestJson<DirectorCritiqueResponseDTO>("/api/director/critique", {
      method: "POST",
      body: formData,
    });
  },
};
