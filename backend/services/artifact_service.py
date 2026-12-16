from __future__ import annotations

import logging
from typing import List

from config import settings
from model_loader import ArtifactRegistry
from schemas import (
    DatasetStatistics,
    ExplainableAiPayload,
    FeatureMetadata,
    FeatureSchemaConfig,
    HealthResponse,
    ModelComparisonPayload,
    OverviewSummary,
    ThreatRecord,
)

logger = logging.getLogger("cicshield.services.artifact")


class ArtifactService:
    """Serves read-only health, metadata, analytics, performance, XAI, and threat views."""

    def __init__(self, registry: ArtifactRegistry) -> None:
        self.registry = registry

    def get_health(self) -> HealthResponse:
        binary_loaded = self.registry.get_binary_model() is not None
        multiclass_loaded = self.registry.get_multiclass_model() is not None
        any_loaded = self.registry.has_any_model()
        schema_loaded = self.registry.has_feature_schema()

        if any_loaded and schema_loaded:
            msg = "Backend connected & trained model artifacts loaded."
        elif any_loaded:
            msg = "Model loaded, awaiting feature_metadata.json from Kaggle notebook."
        else:
            msg = "Backend reachable, awaiting trained model artifacts."

        return HealthResponse(
            status="ok",
            modelLoaded=any_loaded and schema_loaded,
            activeModelName=self.registry.get_active_model_name(),
            binaryModelLoaded=binary_loaded,
            multiclassModelLoaded=multiclass_loaded,
            availableModels=self.registry.list_model_names(),
            featureSchemaLoaded=schema_loaded,
            message=msg,
            artifactsDir=str(settings.artifacts_dir),
        )

    def get_feature_schema(self) -> FeatureSchemaConfig:
        raw = self.registry.state.feature_schema_raw
        features = self.registry.state.feature_list

        if not raw or not features:
            return FeatureSchemaConfig(
                schemaVersion=None,
                source="unconfigured_template",
                datasetName=settings.dataset_name,
                featureCount=0,
                features=[],
                notes=(
                    "Feature metadata not exported yet. Place feature_metadata.json from the Kaggle training notebook in the artifacts directory."
                ),
            )

        parsed_features = [FeatureMetadata(**f) for f in features]
        return FeatureSchemaConfig(
            schemaVersion=str(raw.get("schemaVersion")) if raw.get("schemaVersion") else None,
            source="backend_metadata",
            datasetName=str(raw.get("datasetName") or settings.dataset_name),
            featureCount=len(parsed_features),
            features=parsed_features,
            notes=raw.get("notes"),
        )

    def get_overview(self, runtime_threats: List[ThreatRecord]) -> OverviewSummary:
        raw = self.registry.state.overview_summary
        if raw:
            try:
                summary = OverviewSummary(**raw)
                if runtime_threats:
                    combined = list(runtime_threats) + list(summary.recentDetections)
                    summary.recentDetections = combined[:20]
                return summary
            except Exception as exc:
                logger.warning("Failed to parse overview_summary.json: %s", exc)

        # Fallback to strictly unavailable empty structure derived only from real loaded counts
        trained_count = (
            len(self.registry.state.models) if self.registry.has_any_model() else None
        )
        return OverviewSummary(
            totalAnalyzedTraffic=None,
            detectedAttacks=None,
            benignTraffic=None,
            trainedModelsCount=trained_count,
            trafficDistribution=[],
            attackCategories=[],
            modelOverview=[],
            recentDetections=list(runtime_threats)[:20],
            datasetSummary=None,
        )

    def get_model_performance(self) -> ModelComparisonPayload:
        raw = self.registry.state.model_performance
        if raw:
            try:
                return ModelComparisonPayload(**raw)
            except Exception as exc:
                logger.warning("Failed to parse model_performance.json: %s", exc)

        return ModelComparisonPayload(
            artifactSource=None,
            evaluatedAt=None,
            models=[],
        )

    def get_dataset_analytics(self) -> DatasetStatistics:
        raw = self.registry.state.dataset_analytics
        if raw:
            try:
                return DatasetStatistics(**raw)
            except Exception as exc:
                logger.warning("Failed to parse dataset_analytics.json: %s", exc)

        return DatasetStatistics(
            datasetName=settings.dataset_name,
            totalRows=None,
            totalFeatures=None,
            benignCount=None,
            attackCount=None,
            attackCategoriesCount=None,
            missingValuesTotal=None,
            duplicateRowsCount=None,
            classDistribution=[],
            attackCategoryDistribution=[],
            featureDistributions=[],
            missingValuesByFeature=[],
        )

    def get_xai_global(self) -> ExplainableAiPayload:
        raw = self.registry.state.xai_global
        if raw:
            try:
                return ExplainableAiPayload(**raw)
            except Exception as exc:
                logger.warning("Failed to parse xai_global.json: %s", exc)

        return ExplainableAiPayload(
            modelName=None,
            explainerType=None,
            sampleCount=None,
            globalImportance=[],
            shapSummaryPoints=[],
            latestLocalExplanation=None,
        )

    def get_threats(self, runtime_threats: List[ThreatRecord]) -> List[ThreatRecord]:
        exported: List[ThreatRecord] = []
        for item in self.registry.state.threats:
            try:
                exported.append(ThreatRecord(**item))
            except Exception as exc:
                logger.warning("Skipping invalid threat record in threats.json: %s", exc)

        return list(runtime_threats) + exported
