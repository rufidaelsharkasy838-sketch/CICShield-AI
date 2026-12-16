from fastapi import APIRouter, Request

from schemas import FeatureSchemaConfig

router = APIRouter(prefix="/api/features", tags=["Features"])


@router.get("/schema", response_model=FeatureSchemaConfig)
async def get_feature_schema(request: Request) -> FeatureSchemaConfig:
    return request.app.state.artifact_service.get_feature_schema()
