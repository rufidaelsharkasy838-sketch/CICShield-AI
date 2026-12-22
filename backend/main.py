from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import configure_logging, settings
from inference import InferenceEngine
from model_loader import ArtifactRegistry
from routers import dataset, features, health, models, overview, predict, threats, xai
from services import ArtifactService, PredictionService

configure_logging()
logger = logging.getLogger("cicshield.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting %s...", settings.app_name)

    registry = ArtifactRegistry(settings)
    registry.load_all()

    app.state.registry = registry
    app.state.artifact_service = ArtifactService(registry)
    app.state.prediction_service = PredictionService(
        registry,
        InferenceEngine()
    )

    yield

    logger.info("Shutting down %s.", settings.app_name)


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        description=settings.app_description,
        version="0.1.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request,
        exc: Exception
    ) -> JSONResponse:
        logger.exception(
            "Unhandled error on %s %s: %s",
            request.method,
            request.url.path,
            exc
        )

        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "detail": "Internal server error during request processing."
            },
        )

    # Root endpoint
    @app.get("/", tags=["Root"])
    async def root():
        return {
            "name": settings.app_name,
            "status": "ok",
            "health": "/health",
            "docs": "/docs",
        }

    # Application routers
    app.include_router(health.router)
    app.include_router(overview.router)
    app.include_router(features.router)
    app.include_router(predict.router)
    app.include_router(models.router)
    app.include_router(dataset.router)
    app.include_router(xai.router)
    app.include_router(threats.router)

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host=settings.host,
        port=settings.port,
        reload=False,
        log_level=settings.log_level.lower(),
    )
