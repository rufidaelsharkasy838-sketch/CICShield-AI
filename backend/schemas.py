from __future__ import annotations

from typing import Dict, List, Literal, Optional, Union

from pydantic import BaseModel, Field


TrafficVerdict = Literal["Benign", "Attack"]
ThreatSeverity = Literal["Low", "Medium", "High", "Critical"]
FeatureInputType = Literal["integer", "float"]


class ModelSlotSummary(BaseModel):
    modelId: str
    modelName: str
    taskType: Literal["binary", "multiclass"]


class HealthResponse(BaseModel):
    status: str = "ok"
    modelLoaded: bool = False
    activeModelName: Optional[str] = None
    binaryModelLoaded: bool = False
    multiclassModelLoaded: bool = False
    availableModels: List[str] = Field(default_factory=list)
    availableModelSlots: List[ModelSlotSummary] = Field(default_factory=list)
    featureSchemaLoaded: bool = False
    message: str
    artifactsDir: str


class FeatureMetadata(BaseModel):
    key: str
    label: str
    description: str
    group: str = "Flow Features"
    inputType: FeatureInputType = "float"
    unit: Optional[str] = None
    min: Optional[float] = None
    max: Optional[float] = None
    step: Optional[Union[float, Literal["any"]]] = "any"
    required: bool = True
    defaultValue: Optional[str] = None


class FeatureSchemaConfig(BaseModel):
    schemaVersion: Optional[str] = None
    source: Literal["unconfigured_template", "backend_metadata", "custom_imported"] = (
        "unconfigured_template"
    )
    datasetName: str = "CIC-IDS-Collection"
    featureCount: int = 0
    features: List[FeatureMetadata] = Field(default_factory=list)
    notes: Optional[str] = None


class PredictionRequestMetadata(BaseModel):
    source: Optional[str] = None
    submittedAt: Optional[str] = None


class PredictionRequest(BaseModel):
    modelId: Optional[str] = None
    features: Dict[str, float]
    metadata: Optional[PredictionRequestMetadata] = None


class ClassProbability(BaseModel):
    label: str
    probability: float
    isAttack: bool


class LocalFeatureContribution(BaseModel):
    featureKey: str
    featureLabel: str
    featureValue: float
    shapValue: float
    direction: Literal["increases_risk", "decreases_risk"]


class PredictionResponse(BaseModel):
    predictionId: str
    verdict: TrafficVerdict
    predictedClass: str
    confidence: float
    severity: Optional[ThreatSeverity] = None
    modelName: str
    modelVersion: Optional[str] = None
    inferenceTimeMs: Optional[float] = None
    timestamp: str
    probabilities: List[ClassProbability] = Field(default_factory=list)
    topContributions: Optional[List[LocalFeatureContribution]] = None
    explanationSummary: Optional[str] = None


class CurvePoint(BaseModel):
    x: float
    y: float
    threshold: Optional[float] = None


class ConfusionMatrixData(BaseModel):
    labels: List[str] = Field(default_factory=list)
    matrix: List[List[int]] = Field(default_factory=list)


class ModelMetrics(BaseModel):
    modelId: str
    modelName: str
    algorithmFamily: str
    taskType: Optional[Literal["binary", "multiclass"]] = None
    accuracy: float
    precision: float
    recall: float
    f1Score: float
    rocAuc: Optional[float] = None
    trainingTimeSec: Optional[float] = None
    inferenceTimeMs: Optional[float] = None
    trainedOnSamples: Optional[int] = None
    confusionMatrix: Optional[ConfusionMatrixData] = None
    rocCurve: Optional[List[CurvePoint]] = None
    prCurve: Optional[List[CurvePoint]] = None
    isPrimary: Optional[bool] = None
    isDeployed: Optional[bool] = None


class ModelComparisonPayload(BaseModel):
    artifactSource: Optional[str] = None
    evaluatedAt: Optional[str] = None
    models: List[ModelMetrics] = Field(default_factory=list)


class TrafficDistributionPoint(BaseModel):
    name: str
    benign: int
    attack: int


class AttackCategoryPoint(BaseModel):
    category: str
    count: int
    percentage: Optional[float] = None


class ClassDistributionItem(BaseModel):
    label: str
    count: int
    isBenign: bool


class FeatureDistributionBin(BaseModel):
    binLabel: str
    benignCount: int
    attackCount: int


class FeatureDistributionStat(BaseModel):
    featureKey: str
    featureLabel: str
    mean: Optional[float] = None
    stdDev: Optional[float] = None
    min: Optional[float] = None
    max: Optional[float] = None
    bins: List[FeatureDistributionBin] = Field(default_factory=list)


class MissingValueStat(BaseModel):
    featureKey: str
    missingCount: int
    missingPercentage: float


class DatasetStatistics(BaseModel):
    datasetName: str = "CIC-IDS-Collection"
    datasetSource: Optional[str] = None
    lastUpdatedAt: Optional[str] = None
    totalRows: Optional[int] = None
    totalFeatures: Optional[int] = None
    developmentRows: Optional[int] = None
    holdoutRows: Optional[int] = None
    holdoutFraction: Optional[float] = None
    benignCount: Optional[int] = None
    attackCount: Optional[int] = None
    attackCategoriesCount: Optional[int] = None
    missingValuesTotal: Optional[int] = None
    duplicateRowsCount: Optional[int] = None
    classNames: List[str] = Field(default_factory=list)
    classDistribution: List[ClassDistributionItem] = Field(default_factory=list)
    attackCategoryDistribution: List[AttackCategoryPoint] = Field(default_factory=list)
    featureDistributions: List[FeatureDistributionStat] = Field(default_factory=list)
    missingValuesByFeature: List[MissingValueStat] = Field(default_factory=list)


class GlobalFeatureImportanceItem(BaseModel):
    featureKey: str
    featureLabel: str
    meanAbsShap: float
    importanceRank: int
    metricName: Optional[str] = None


class ShapSummaryPoint(BaseModel):
    featureKey: str
    featureLabel: str
    shapValue: float
    normalizedFeatureValue: float


class LocalExplanation(BaseModel):
    predictionId: str
    predictedClass: str
    baseValue: float
    outputValue: float
    contributions: List[LocalFeatureContribution] = Field(default_factory=list)


class ExplainableAiPayload(BaseModel):
    modelName: Optional[str] = None
    explainerType: Optional[str] = None
    sampleCount: Optional[int] = None
    importanceMetricLabel: Optional[str] = None
    globalImportance: List[GlobalFeatureImportanceItem] = Field(default_factory=list)
    permutationImportance: List[GlobalFeatureImportanceItem] = Field(default_factory=list)
    shapSummaryPoints: List[ShapSummaryPoint] = Field(default_factory=list)
    latestLocalExplanation: Optional[LocalExplanation] = None


class ThreatRecord(BaseModel):
    id: str
    timestamp: str
    attackCategory: str
    predictedLabel: str
    severity: ThreatSeverity
    confidence: float
    modelName: str
    sourceDescriptor: Optional[str] = None
    destinationPort: Optional[int] = None
    protocol: Optional[str] = None
    explanation: Optional[str] = None
    featureSnapshot: Optional[Dict[str, float]] = None
    topContributions: Optional[List[LocalFeatureContribution]] = None


class DatasetSummaryCard(BaseModel):
    datasetName: str
    totalRecords: Optional[int] = None
    featureCount: Optional[int] = None
    attackFamiliesCount: Optional[int] = None
    lastSyncedAt: Optional[str] = None


class OverviewSummary(BaseModel):
    totalAnalyzedTraffic: Optional[int] = None
    detectedAttacks: Optional[int] = None
    benignTraffic: Optional[int] = None
    trainedModelsCount: Optional[int] = None
    trafficDistribution: List[TrafficDistributionPoint] = Field(default_factory=list)
    attackCategories: List[AttackCategoryPoint] = Field(default_factory=list)
    modelOverview: List[ModelMetrics] = Field(default_factory=list)
    recentDetections: List[ThreatRecord] = Field(default_factory=list)
    datasetSummary: Optional[DatasetSummaryCard] = None
