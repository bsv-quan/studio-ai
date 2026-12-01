from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.repositories.photo_repository import PhotoRepository
from app.schemas.photo_schema import ArtTemplateResponse, CategoryType

router = APIRouter(prefix="/api", tags=["templates"])


@router.get("/templates", response_model=list[ArtTemplateResponse])
async def list_templates(
    category: CategoryType | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> list[ArtTemplateResponse]:
    repo = PhotoRepository(db)
    rows = await repo.list_templates(category=category)
    return [ArtTemplateResponse.model_validate(row) for row in rows]
