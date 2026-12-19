from fastapi import APIRouter, Request

from schemas import ExplainableAiPayload

router = APIRouter(prefix="/api/xai", tags=["Explainable AI"])


@router.get("/global", response_model=ExplainableAiPayload)
async def get_global_xai(request: Request) -> ExplainableAiPayload:
    latest_local = request.app.state.prediction_service.get_latest_local_explanation()
    return request.app.state.artifact_service.get_xai_global(latest_local)
