from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

from config import settings
from inference import is_benign_label
from model_loader import ArtifactRegistry
from schemas import (
    AttackCategoryPoint,
    DatasetStatistics,
    DatasetSummaryCard,
    ExplainableAiPayload,
    FeatureMetadata,
    FeatureSchemaConfig,
    GlobalFeatureImportanceItem,
    HealthResponse,
    LocalExplanation,
    ModelComparisonPayload,
    ModelMetrics,
    ModelSlotSummary,
    OverviewSummary,
    ThreatRecord,
    TrafficDistributionPoint,
)

logger = logging.getLogger("cicshield.services.artifact")


class ArtifactService:
    """Serves real Kaggle model metrics, schemas, dataset metadata, XAI reports, and runtime views."""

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
            msg = "Model loaded, awaiting feature schema metadata."
        else:
            msg = "Backend reachable, awaiting trained model artifacts."

        slots = [
            ModelSlotSummary(
                modelId=slot.model_id,
                modelName=slot.model_name,
                taskType=slot.task_type,
            )
            for slot in self.registry.state.models.values()
        ]

        return HealthResponse(
            status="ok",
            modelLoaded=any_loaded and schema_loaded,
            activeModelName=self.registry.get_active_model_name(),
            binaryModelLoaded=binary_loaded,
            multiclassModelLoaded=multiclass_loaded,
            availableModels=self.registry.list_model_names(),
            availableModelSlots=slots,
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
                    "Feature metadata not exported yet. Place model_metadata.json or feature_metadata.json from the Kaggle training notebook in the artifacts directory."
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

    def get_overview(
        self,
        runtime_threats: List[ThreatRecord],
        runtime_stats: Optional[Dict[str, Any]] = None,
    ) -> OverviewSummary:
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

        perf = self.get_model_performance()
        dataset_stats = self.get_dataset_analytics()
        run_summary = self.registry.state.run_summary or {}

        dataset_summary: Optional[DatasetSummaryCard] = None
        if dataset_stats.totalRows is not None or dataset_stats.totalFeatures is not None:
            dataset_summary = DatasetSummaryCard(
                datasetName=dataset_stats.datasetName,
                totalRecords=dataset_stats.totalRows,
                featureCount=dataset_stats.totalFeatures,
                attackFamiliesCount=dataset_stats.attackCategoriesCount,
                lastSyncedAt=run_summary.get("timestamp"),
            )

        stats = runtime_stats or {}
        runtime_total = int(stats.get("total", 0) or 0)
        runtime_attacks = int(stats.get("attacks", 0) or 0)
        runtime_benign = int(stats.get("benign", 0) or 0)
        raw_categories = stats.get("attackCategories") or {}

        traffic_distribution: List[TrafficDistributionPoint] = []
        attack_categories: List[AttackCategoryPoint] = []
        if runtime_total > 0:
            traffic_distribution = [
                TrafficDistributionPoint(
                    name="Live Inference Session",
                    benign=runtime_benign,
                    attack=runtime_attacks,
                )
            ]
            if runtime_attacks > 0 and isinstance(raw_categories, dict):
                attack_categories = [
                    AttackCategoryPoint(
                        category=str(cat),
                        count=int(cnt),
                        percentage=round((int(cnt) / runtime_attacks) * 100.0, 2),
                    )
                    for cat, cnt in sorted(
                        raw_categories.items(), key=lambda kv: kv[1], reverse=True
                    )
                ]

        trained_count = (
            len(perf.models)
            if perf.models
            else (len(self.registry.state.models) if self.registry.has_any_model() else None)
        )

        return OverviewSummary(
            totalAnalyzedTraffic=runtime_total if runtime_total > 0 else None,
            detectedAttacks=runtime_attacks if runtime_total > 0 else None,
            benignTraffic=runtime_benign if runtime_total > 0 else None,
            trainedModelsCount=trained_count,
            trafficDistribution=traffic_distribution,
            attackCategories=attack_categories,
            modelOverview=perf.models,
            recentDetections=list(runtime_threats)[:20],
            datasetSummary=dataset_summary,
        )

    def get_model_performance(self) -> ModelComparisonPayload:
        raw = self.registry.state.model_performance
        if raw:
            try:
                return ModelComparisonPayload(**raw)
            except Exception as exc:
                logger.warning("Failed to parse model_performance.json: %s", exc)

        eval_raw = self.registry.state.evaluation_metrics
        if not eval_raw:
            return ModelComparisonPayload(
                artifactSource=None,
                evaluatedAt=None,
                models=[],
            )

        run_summary = self.registry.state.run_summary or {}
        split = eval_raw.get("split") if isinstance(eval_raw.get("split"), dict) else {}
        dev_rows = split.get("development_rows")
        train_sec = (
            eval_raw.get("training_seconds")
            if isinstance(eval_raw.get("training_seconds"), dict)
            else {}
        )

        specs = [
            (
                "multiclass",
                "LightGBM",
                "lgbm-multiclass",
                "LightGBM (Multiclass)",
                "LightGBM",
                "lightgbm_multiclass",
                True,
                "multiclass" in self.registry.state.models,
            ),
            (
                "binary",
                "LightGBM",
                "lgbm-binary",
                "LightGBM (Binary)",
                "LightGBM",
                "lightgbm_binary",
                False,
                "binary" in self.registry.state.models,
            ),
            (
                "multiclass",
                "SGDClassifier",
                "sgd-multiclass",
                "SGDClassifier (Multiclass)",
                "Linear SGD",
                "sgd_multiclass",
                False,
                False,
            ),
            (
                "binary",
                "SGDClassifier",
                "sgd-binary",
                "SGDClassifier (Binary)",
                "Linear SGD",
                "sgd_binary",
                False,
                False,
            ),
        ]

        models: List[ModelMetrics] = []
        for task_key, algo_key, model_id, display_name, family, time_key, is_primary, is_deployed in specs:
            task_block = eval_raw.get(task_key)
            if not isinstance(task_block, dict):
                continue
            metrics_block = task_block.get(algo_key)
            if not isinstance(metrics_block, dict):
                continue

            models.append(
                ModelMetrics(
                    modelId=model_id,
                    modelName=display_name,
                    algorithmFamily=family,
                    taskType=task_key,  # type: ignore[arg-type]
                    accuracy=float(metrics_block.get("Accuracy") or 0.0),
                    precision=float(metrics_block.get("Precision") or 0.0),
                    recall=float(metrics_block.get("Recall") or 0.0),
                    f1Score=float(metrics_block.get("F1") or 0.0),
                    rocAuc=(
                        float(metrics_block["ROC_AUC"])
                        if metrics_block.get("ROC_AUC") is not None
                        else None
                    ),
                    trainingTimeSec=(
                        float(train_sec[time_key])
                        if train_sec.get(time_key) is not None
                        else None
                    ),
                    inferenceTimeMs=None,  # Not exported in evaluation_metrics.json
                    trainedOnSamples=int(dev_rows) if dev_rows is not None else None,
                    confusionMatrix=None,  # Confusion matrix PNG only, no JSON array exported
                    rocCurve=None,
                    prCurve=None,
                    isPrimary=is_primary,
                    isDeployed=is_deployed,
                )
            )

        return ModelComparisonPayload(
            artifactSource="evaluation_metrics.json",
            evaluatedAt=run_summary.get("timestamp"),
            models=models,
        )

    def get_dataset_analytics(self) -> DatasetStatistics:
        raw = self.registry.state.dataset_analytics
        if raw:
            try:
                return DatasetStatistics(**raw)
            except Exception as exc:
                logger.warning("Failed to parse dataset_analytics.json: %s", exc)

        meta = self.registry.state.model_metadata or {}
        eval_raw = self.registry.state.evaluation_metrics or {}
        run_summary = self.registry.state.run_summary or {}
        dataset_block = eval_raw.get("dataset") if isinstance(eval_raw.get("dataset"), dict) else {}
        split_block = eval_raw.get("split") if isinstance(eval_raw.get("split"), dict) else {}

        raw_classes = meta.get("class_names") or dataset_block.get("classes") or []
        class_names = [str(c) for c in raw_classes if str(c).strip()]
        attack_families = [c for c in class_names if not is_benign_label(c)]

        total_rows = (
            meta.get("data_rows_used")
            or run_summary.get("model_rows")
            or dataset_block.get("rows_used")
        )
        total_features = (
            len(self.registry.state.feature_list)
            if self.registry.state.feature_list
            else (run_summary.get("feature_count") or dataset_block.get("feature_count"))
        )
        dev_rows = run_summary.get("development_rows") or split_block.get("development_rows")
        holdout_rows = run_summary.get("holdout_rows") or split_block.get("holdout_rows")
        holdout_frac = split_block.get("holdout_fraction")

        return DatasetStatistics(
            datasetName=settings.dataset_name,
            datasetSource=meta.get("dataset_source"),
            lastUpdatedAt=run_summary.get("timestamp"),
            totalRows=int(total_rows) if total_rows is not None else None,
            totalFeatures=int(total_features) if total_features is not None else None,
            developmentRows=int(dev_rows) if dev_rows is not None else None,
            holdoutRows=int(holdout_rows) if holdout_rows is not None else None,
            holdoutFraction=float(holdout_frac) if holdout_frac is not None else None,
            benignCount=None,  # Per-class row counts were not exported in JSON/CSV
            attackCount=None,
            attackCategoriesCount=len(attack_families) if attack_families else None,
            missingValuesTotal=None,
            duplicateRowsCount=None,
            classNames=class_names,
            classDistribution=[],
            attackCategoryDistribution=[],
            featureDistributions=[],
            missingValuesByFeature=[],
        )

    def get_xai_global(
        self, latest_local_explanation: Optional[LocalExplanation] = None
    ) -> ExplainableAiPayload:
        raw = self.registry.state.xai_global
        if raw:
            try:
                payload = ExplainableAiPayload(**raw)
                if latest_local_explanation is not None:
                    payload.latestLocalExplanation = latest_local_explanation
                return payload
            except Exception as exc:
                logger.warning("Failed to parse xai_global.json: %s", exc)

        global_rows = self.registry.state.global_importance_rows
        perm_rows = self.registry.state.permutation_importance_rows
        run_summary = self.registry.state.run_summary or {}
        eval_raw = self.registry.state.evaluation_metrics or {}
        split_block = eval_raw.get("split") if isinstance(eval_raw.get("split"), dict) else {}

        global_items = [
            GlobalFeatureImportanceItem(
                featureKey=row["featureKey"],
                featureLabel=row["featureLabel"],
                meanAbsShap=float(row["importance"]),
                importanceRank=int(row["importanceRank"]),
                metricName="LightGBM Split Importance",
            )
            for row in global_rows
        ]
        perm_items = [
            GlobalFeatureImportanceItem(
                featureKey=row["featureKey"],
                featureLabel=row["featureLabel"],
                meanAbsShap=float(row["importance"]),
                importanceRank=int(row["importanceRank"]),
                metricName="Permutation Importance (Accuracy Drop)",
            )
            for row in perm_rows
        ]

        has_reports = len(global_items) > 0 or len(perm_items) > 0
        holdout_rows = run_summary.get("holdout_rows") or split_block.get("holdout_rows")

        return ExplainableAiPayload(
            modelName=self.registry.get_active_model_name() if has_reports else None,
            explainerType=(
                "LightGBM Feature Importance + Holdout Permutation + Live TreeSHAP"
                if has_reports
                else None
            ),
            sampleCount=int(holdout_rows) if (perm_items and holdout_rows is not None) else None,
            importanceMetricLabel="LightGBM Split Importance" if global_items else None,
            globalImportance=global_items,
            permutationImportance=perm_items,
            shapSummaryPoints=[],  # Beeswarm points were not exported from Kaggle
            latestLocalExplanation=latest_local_explanation,
        )

    def get_threats(self, runtime_threats: List[ThreatRecord]) -> List[ThreatRecord]:
        exported: List[ThreatRecord] = []
        for item in self.registry.state.threats:
            try:
                exported.append(ThreatRecord(**item))
            except Exception as exc:
                logger.warning("Skipping invalid threat record in threats.json: %s", exc)

        return list(runtime_threats) + exported
