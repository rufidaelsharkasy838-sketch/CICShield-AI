from fastapi import APIRouter, Request

from schemas import ModelComparisonPayload

router = APIRouter(prefix="/api/models", tags=["Models"])


@router.get("/performance", response_model=ModelComparisonPayload)
async def get_model_performance(request: Request) -> ModelComparisonPayload:
    return request.app.state.artifact_service.get_model_performance()
