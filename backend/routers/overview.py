from fastapi import APIRouter, Request

from schemas import OverviewSummary

router = APIRouter(prefix="/api", tags=["Overview"])


@router.get("/overview", response_model=OverviewSummary)
async def get_overview(request: Request) -> OverviewSummary:
    runtime_threats = request.app.state.prediction_service.get_runtime_threats()
    runtime_stats = request.app.state.prediction_service.get_runtime_stats()
    return request.app.state.artifact_service.get_overview(runtime_threats, runtime_stats)
