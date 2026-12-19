export type TrafficVerdict = 'Benign' | 'Attack';

export type ThreatSeverity = 'Low' | 'Medium' | 'High' | 'Critical';

export type FeatureInputType = 'integer' | 'float';

export interface FeatureMetadata {
  key: string;
  label: string;
  description: string;
  group: string;
  inputType: FeatureInputType;
  unit?: string;
  min?: number;
  max?: number;
  step?: number | 'any';
  required?: boolean;
  defaultValue?: string;
}

export interface FeatureSchemaConfig {
  schemaVersion: string | null;
  source: 'unconfigured_template' | 'backend_metadata' | 'custom_imported';
  datasetName: string;
  featureCount: number;
  features: FeatureMetadata[];
  notes?: string;
}

export interface PredictionRequest {
  modelId?: string;
  features: Record<string, number>;
  metadata?: {
    source?: string;
    submittedAt?: string;
  };
}

export interface ClassProbability {
  label: string;
  probability: number;
  isAttack: boolean;
}

export interface LocalFeatureContribution {
  featureKey: string;
  featureLabel: string;
  featureValue: number;
  shapValue: number;
  direction: 'increases_risk' | 'decreases_risk';
}

export interface PredictionResponse {
  predictionId: string;
  verdict: TrafficVerdict;
  predictedClass: string;
  confidence: number;
  severity?: ThreatSeverity;
  modelName: string;
  modelVersion?: string;
  inferenceTimeMs?: number;
  timestamp: string;
  probabilities: ClassProbability[];
  topContributions?: LocalFeatureContribution[];
  explanationSummary?: string;
}

export interface CurvePoint {
  x: number;
  y: number;
  threshold?: number;
}

export interface ConfusionMatrixData {
  labels: string[];
  matrix: number[][];
}

export interface ModelMetrics {
  modelId: string;
  modelName: string;
  algorithmFamily: string;
  taskType?: 'binary' | 'multiclass' | null;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number | null;
  trainingTimeSec: number | null;
  inferenceTimeMs: number | null;
  trainedOnSamples?: number | null;
  confusionMatrix?: ConfusionMatrixData | null;
  rocCurve?: CurvePoint[] | null;
  prCurve?: CurvePoint[] | null;
  isPrimary?: boolean;
  isDeployed?: boolean;
}

export interface ModelComparisonPayload {
  artifactSource: string | null;
  evaluatedAt: string | null;
  models: ModelMetrics[];
}

export interface TrafficDistributionPoint {
  name: string;
  benign: number;
  attack: number;
}

export interface AttackCategoryPoint {
  category: string;
  count: number;
  percentage?: number;
}

export interface ClassDistributionItem {
  label: string;
  count: number;
  isBenign: boolean;
}

export interface FeatureDistributionBin {
  binLabel: string;
  benignCount: number;
  attackCount: number;
}

export interface FeatureDistributionStat {
  featureKey: string;
  featureLabel: string;
  mean: number | null;
  stdDev: number | null;
  min: number | null;
  max: number | null;
  bins: FeatureDistributionBin[];
}

export interface MissingValueStat {
  featureKey: string;
  missingCount: number;
  missingPercentage: number;
}

export interface DatasetStatistics {
  datasetName: string;
  datasetSource?: string | null;
  lastUpdatedAt?: string | null;
  totalRows: number | null;
  totalFeatures: number | null;
  developmentRows?: number | null;
  holdoutRows?: number | null;
  holdoutFraction?: number | null;
  benignCount: number | null;
  attackCount: number | null;
  attackCategoriesCount: number | null;
  missingValuesTotal: number | null;
  duplicateRowsCount: number | null;
  classNames?: string[];
  classDistribution: ClassDistributionItem[];
  attackCategoryDistribution: AttackCategoryPoint[];
  featureDistributions: FeatureDistributionStat[];
  missingValuesByFeature: MissingValueStat[];
}

export interface GlobalFeatureImportanceItem {
  featureKey: string;
  featureLabel: string;
  meanAbsShap: number;
  importanceRank: number;
  metricName?: string | null;
}

export interface ShapSummaryPoint {
  featureKey: string;
  featureLabel: string;
  shapValue: number;
  normalizedFeatureValue: number;
}

export interface ExplainableAiPayload {
  modelName: string | null;
  explainerType: string | null;
  sampleCount: number | null;
  importanceMetricLabel?: string | null;
  globalImportance: GlobalFeatureImportanceItem[];
  permutationImportance?: GlobalFeatureImportanceItem[];
  shapSummaryPoints: ShapSummaryPoint[];
  latestLocalExplanation: {
    predictionId: string;
    predictedClass: string;
    baseValue: number;
    outputValue: number;
    contributions: LocalFeatureContribution[];
  } | null;
}

export interface ThreatRecord {
  id: string;
  timestamp: string;
  attackCategory: string;
  predictedLabel: string;
  severity: ThreatSeverity;
  confidence: number;
  modelName: string;
  sourceDescriptor?: string;
  destinationPort?: number;
  protocol?: string;
  explanation?: string;
  featureSnapshot?: Record<string, number>;
  topContributions?: LocalFeatureContribution[];
}

export interface OverviewSummary {
  totalAnalyzedTraffic: number | null;
  detectedAttacks: number | null;
  benignTraffic: number | null;
  trainedModelsCount: number | null;
  trafficDistribution: TrafficDistributionPoint[];
  attackCategories: AttackCategoryPoint[];
  modelOverview: ModelMetrics[];
  recentDetections: ThreatRecord[];
  datasetSummary: {
    datasetName: string;
    totalRecords: number | null;
    featureCount: number | null;
    attackFamiliesCount: number | null;
    lastSyncedAt: string | null;
  } | null;
}

export interface ModelSlotSummary {
  modelId: string;
  modelName: string;
  taskType: 'binary' | 'multiclass';
}

export interface BackendHealthStatus {
  connected: boolean;
  baseUrl: string;
  modelLoaded: boolean;
  binaryModelLoaded?: boolean;
  multiclassModelLoaded?: boolean;
  featureSchemaLoaded?: boolean;
  activeModelName: string | null;
  availableModelSlots?: ModelSlotSummary[];
  message: string;
  checkedAt: string | null;
}

export interface ApiError {
  code: 'BACKEND_NOT_CONFIGURED' | 'NETWORK_ERROR' | 'HTTP_ERROR' | 'TIMEOUT' | 'INVALID_RESPONSE';
  status?: number;
  message: string;
  detail?: string;
}
