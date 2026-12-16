from typing import List

from fastapi import APIRouter, Request

from schemas import ThreatRecord

router = APIRouter(prefix="/api", tags=["Threats"])


@router.get("/threats", response_model=List[ThreatRecord])
async def get_threats(request: Request) -> List[ThreatRecord]:
    runtime_threats = request.app.state.prediction_service.get_runtime_threats()
    return request.app.state.artifact_service.get_threats(runtime_threats)
