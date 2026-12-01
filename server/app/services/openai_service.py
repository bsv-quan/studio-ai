import asyncio
import base64
import logging
import time
from abc import ABC, abstractmethod
from pathlib import Path

from app.core.config import settings
from app.services.image_processor import ImageProcessor

logger = logging.getLogger(__name__)

# Ordered fallback chain preferring the highest-preservation OpenAI image models
DEFAULT_MODEL_CANDIDATES = (
    "gpt-image-2",
    "gpt-image-1.5",
    "gpt-image-1-mini",
)


class AIImageAdapter(ABC):
    """Adapter interface so OpenAI, Replicate, or fal.ai engines can be swapped seamlessly."""

    engine_name: str

    @abstractmethod
    async def transform(
        self,
        source_path: Path,
        output_path: Path,
        prompt: str,
        filter_profile: str,
        fidelity: str = "high",
    ) -> tuple[int, int, str]:
        raise NotImplementedError


class StudioLocalDemoAdapter(AIImageAdapter):
    """Safe Fallback / Local Demo Filter Mode powered by OpenCV + Pillow."""

    engine_name = "studio-local-demo"

    async def transform(
        self,
        source_path: Path,
        output_path: Path,
        prompt: str,
        filter_profile: str,
        fidelity: str = "high",
    ) -> tuple[int, int, str]:
        started = time.perf_counter()
        width, height = await asyncio.to_thread(
            ImageProcessor.apply_studio_profile, source_path, output_path, filter_profile
        )
        elapsed = time.perf_counter() - started
        logger.info(
            "[AI][studio-local-demo] Applied profile=%s fidelity=%s -> %sx%s in %.2fs",
            filter_profile,
            fidelity,
            width,
            height,
            elapsed,
        )
        return width, height, self.engine_name


class OpenAIImageAdapter(AIImageAdapter):
    """OpenAI Image Edit adapter with GPT Image 1.5 input_fidelity support & model fallback chain."""

    engine_name = "openai"

    def __init__(self, api_key: str, model: str) -> None:
        self._api_key = api_key
        self._model = model
        self._fallback = StudioLocalDemoAdapter()

    def _candidate_models(self) -> list[str]:
        candidates: list[str] = []
        for m in (self._model, *DEFAULT_MODEL_CANDIDATES):
            cleaned = (m or "").strip()
            if cleaned and cleaned != "gpt-image-1" and cleaned not in candidates:
                candidates.append(cleaned)
        return candidates or list(DEFAULT_MODEL_CANDIDATES)

    async def transform(
        self,
        source_path: Path,
        output_path: Path,
        prompt: str,
        filter_profile: str,
        fidelity: str = "high",
    ) -> tuple[int, int, str]:
        if not self._api_key:
            logger.info("[AI] OPENAI_API_KEY not configured; using studio-local-demo adapter.")
            return await self._fallback.transform(
                source_path, output_path, prompt, filter_profile, fidelity
            )

        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=self._api_key)
        last_error: Exception | None = None

        for model_name in self._candidate_models():
            started = time.perf_counter()
            extra_body: dict[str, str] = {}
            # GPT Image 1.5 supports explicit input_fidelity ('high' | 'low')
            if model_name == "gpt-image-1.5":
                extra_body["input_fidelity"] = "high" if fidelity in {"high", "balanced"} else "low"

            logger.info(
                "[AI][openai] Calling images.edit model=%s profile=%s fidelity=%s extra=%s prompt_len=%d",
                model_name,
                filter_profile,
                fidelity,
                extra_body or "default",
                len(prompt),
            )
            try:
                with source_path.open("rb") as image_file:
                    kwargs: dict = {
                        "model": model_name,
                        "image": image_file,
                        "prompt": prompt,
                    }
                    if extra_body:
                        kwargs["extra_body"] = extra_body
                    response = await client.images.edit(**kwargs)

                b64_payload = response.data[0].b64_json if response.data else None
                if not b64_payload:
                    raise RuntimeError("OpenAI image response did not include b64_json data.")

                raw_bytes = base64.b64decode(b64_payload)
                output_path.parent.mkdir(parents=True, exist_ok=True)
                temp_path = output_path.with_suffix(".raw.png")
                temp_path.write_bytes(raw_bytes)
                width, height = await asyncio.to_thread(
                    ImageProcessor.normalize_image, temp_path, output_path
                )
                temp_path.unlink(missing_ok=True)

                elapsed = time.perf_counter() - started
                engine_tag = f"openai:{model_name}"
                logger.info(
                    "[AI][%s] SUCCESS -> %sx%s in %.2fs",
                    engine_tag,
                    width,
                    height,
                    elapsed,
                )
                return width, height, engine_tag
            except Exception as exc:
                last_error = exc
                err_text = str(exc)
                logger.warning("[AI][openai] model=%s failed: %s", model_name, err_text)

                # Retry same model without input_fidelity if parameter is rejected by endpoint
                if extra_body and ("input_fidelity" in err_text or "unknown_parameter" in err_text):
                    try:
                        with source_path.open("rb") as image_file:
                            response = await client.images.edit(
                                model=model_name,
                                image=image_file,
                                prompt=prompt,
                            )
                        b64_payload = response.data[0].b64_json if response.data else None
                        if b64_payload:
                            raw_bytes = base64.b64decode(b64_payload)
                            output_path.parent.mkdir(parents=True, exist_ok=True)
                            temp_path = output_path.with_suffix(".raw.png")
                            temp_path.write_bytes(raw_bytes)
                            width, height = await asyncio.to_thread(
                                ImageProcessor.normalize_image, temp_path, output_path
                            )
                            temp_path.unlink(missing_ok=True)
                            elapsed = time.perf_counter() - started
                            engine_tag = f"openai:{model_name}"
                            logger.info(
                                "[AI][%s] SUCCESS (default params) -> %sx%s in %.2fs",
                                engine_tag,
                                width,
                                height,
                                elapsed,
                            )
                            return width, height, engine_tag
                    except Exception as retry_exc:
                        last_error = retry_exc
                        err_text = str(retry_exc)

                if (
                    "does not exist" in err_text
                    or "model_not_found" in err_text
                    or "invalid_value" in err_text
                ):
                    continue
                break

        logger.warning(
            "[AI][openai] All attempts failed (last=%s); falling back to studio-local-demo.",
            last_error,
        )
        return await self._fallback.transform(
            source_path, output_path, prompt, filter_profile, fidelity
        )


def get_ai_adapter() -> AIImageAdapter:
    if settings.openai_api_key:
        return OpenAIImageAdapter(
            api_key=settings.openai_api_key,
            model=settings.openai_image_model,
        )
    return StudioLocalDemoAdapter()
