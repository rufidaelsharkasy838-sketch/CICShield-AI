from fastapi import APIRouter, Request

from schemas import DatasetStatistics

router = APIRouter(prefix="/api/dataset", tags=["Dataset"])


@router.get("/analytics", response_model=DatasetStatistics)
async def get_dataset_analytics(request: Request) -> DatasetStatistics:
    return request.app.state.artifact_service.get_dataset_analytics()
