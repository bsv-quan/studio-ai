from sqlalchemy import Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ArtTemplate(Base):
    __tablename__ = "art_templates"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    category: Mapped[str] = mapped_column(String(32), index=True)
    name: Mapped[str] = mapped_column(String(120))
    subtitle: Mapped[str] = mapped_column(String(180))
    description: Mapped[str] = mapped_column(Text)
    prompt_base: Mapped[str] = mapped_column(Text)
    default_fidelity: Mapped[str] = mapped_column(String(24), default="high")
    filter_profile: Mapped[str] = mapped_column(String(48), default="leica_editorial")
    accent_from: Mapped[str] = mapped_column(String(24), default="#E5A93C")
    accent_to: Mapped[str] = mapped_column(String(24), default="#1F242D")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
