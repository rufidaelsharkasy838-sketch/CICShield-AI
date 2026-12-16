from fastapi import APIRouter, Request

from schemas import HealthResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse)
async def get_health(request: Request) -> HealthResponse:
    return request.app.state.artifact_service.get_health()
