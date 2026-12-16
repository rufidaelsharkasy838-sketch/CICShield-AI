from fastapi import APIRouter, HTTPException, Request, status

from inference import FeatureValidationError, ModelNotReadyError
from schemas import PredictionRequest, PredictionResponse

router = APIRouter(prefix="/api", tags=["Prediction"])


@router.post("/predict", response_model=PredictionResponse)
async def predict_traffic(
    payload: PredictionRequest,
    request: Request,
) -> PredictionResponse:
    try:
        return request.app.state.prediction_service.predict(payload)
    except ModelNotReadyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except FeatureValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"message": exc.message, "fieldErrors": exc.field_errors},
        ) from exc
