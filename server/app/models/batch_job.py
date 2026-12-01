from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class BatchJob(Base):
    __tablename__ = "batch_jobs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    name: Mapped[str] = mapped_column(String(160), default="Studio Batch")
    status: Mapped[str] = mapped_column(String(32), default="queued", index=True)
    default_template_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    fidelity: Mapped[str] = mapped_column(String(24), default="high")
    auto_sharpen: Mapped[bool] = mapped_column(Boolean, default=True)
    custom_prompt: Mapped[str] = mapped_column(Text, default="")
    total_count: Mapped[int] = mapped_column(Integer, default=0)
    completed_count: Mapped[int] = mapped_column(Integer, default=0)
    failed_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    items: Mapped[list["PhotoItem"]] = relationship(
        "PhotoItem",
        back_populates="batch_job",
        cascade="all, delete-orphan",
        order_by="PhotoItem.created_at",
    )


class PhotoItem(Base):
    __tablename__ = "photo_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid4()))
    batch_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("batch_jobs.id", ondelete="CASCADE"), index=True
    )
    original_filename: Mapped[str] = mapped_column(String(255))
    original_path: Mapped[str] = mapped_column(String(512))
    output_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    template_id: Mapped[str] = mapped_column(String(64), default="portrait-leica-editorial")
    category: Mapped[str] = mapped_column(String(32), default="portrait")
    fidelity: Mapped[str] = mapped_column(String(24), default="high")
    custom_prompt: Mapped[str] = mapped_column(Text, default="")
    applied_prompt: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(32), default="queued", index=True)
    progress: Mapped[int] = mapped_column(Integer, default=0)
    width: Mapped[int] = mapped_column(Integer, default=0)
    height: Mapped[int] = mapped_column(Integer, default=0)
    ai_engine: Mapped[str] = mapped_column(String(40), default="studio-local-demo")
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    batch_job: Mapped["BatchJob"] = relationship("BatchJob", back_populates="items")
