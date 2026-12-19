import { API_ENDPOINTS, getConfiguredApiBaseUrl } from '../config/apiConfig';
import type {
  BackendHealthStatus,
  DatasetStatistics,
  ExplainableAiPayload,
  FeatureSchemaConfig,
  ModelComparisonPayload,
  OverviewSummary,
  PredictionRequest,
  PredictionResponse,
  ThreatRecord,
} from '../types';
import { apiRequest, type ApiResult } from './apiClient';

interface RawHealthResponse {
  status?: string;
  model_loaded?: boolean;
  modelLoaded?: boolean;
  binaryModelLoaded?: boolean;
  multiclassModelLoaded?: boolean;
  featureSchemaLoaded?: boolean;
  active_model?: string | null;
  activeModelName?: string | null;
  availableModelSlots?: Array<{
    modelId: string;
    modelName: string;
    taskType: 'binary' | 'multiclass';
  }>;
  message?: string;
}

export const cicshieldApi = {
  async checkHealth(): Promise<BackendHealthStatus> {
    const baseUrl = getConfiguredApiBaseUrl();
    const checkedAt = new Date().toISOString();

    if (!baseUrl) {
      return {
        connected: false,
        baseUrl: '',
        modelLoaded: false,
        binaryModelLoaded: false,
        multiclassModelLoaded: false,
        featureSchemaLoaded: false,
        activeModelName: null,
        availableModelSlots: [],
        message: 'Waiting for FastAPI backend configuration',
        checkedAt,
      };
    }

    const res = await apiRequest<RawHealthResponse>(API_ENDPOINTS.health, { method: 'GET' });
    if (res.error || !res.data) {
      return {
        connected: false,
        baseUrl,
        modelLoaded: false,
        binaryModelLoaded: false,
        multiclassModelLoaded: false,
        featureSchemaLoaded: false,
        activeModelName: null,
        availableModelSlots: [],
        message: res.error?.message ?? 'Backend unreachable',
        checkedAt,
      };
    }

    const modelLoaded = Boolean(res.data.modelLoaded ?? res.data.model_loaded);
    const activeModelName = res.data.activeModelName ?? res.data.active_model ?? null;

    return {
      connected: true,
      baseUrl,
      modelLoaded,
      binaryModelLoaded: Boolean(res.data.binaryModelLoaded),
      multiclassModelLoaded: Boolean(res.data.multiclassModelLoaded),
      featureSchemaLoaded: Boolean(res.data.featureSchemaLoaded),
      activeModelName,
      availableModelSlots: res.data.availableModelSlots ?? [],
      message:
        res.data.message ??
        (modelLoaded ? 'Backend connected & model ready' : 'Backend reachable, awaiting model artifacts'),
      checkedAt,
    };
  },

  getOverview(): Promise<ApiResult<OverviewSummary>> {
    return apiRequest<OverviewSummary>(API_ENDPOINTS.overview, { method: 'GET' });
  },

  getFeatureSchema(): Promise<ApiResult<FeatureSchemaConfig>> {
    return apiRequest<FeatureSchemaConfig>(API_ENDPOINTS.featureSchema, { method: 'GET' });
  },

  predictTraffic(payload: PredictionRequest): Promise<ApiResult<PredictionResponse>> {
    return apiRequest<PredictionResponse>(API_ENDPOINTS.predict, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getModelPerformance(): Promise<ApiResult<ModelComparisonPayload>> {
    return apiRequest<ModelComparisonPayload>(API_ENDPOINTS.modelPerformance, { method: 'GET' });
  },

  getDatasetAnalytics(): Promise<ApiResult<DatasetStatistics>> {
    return apiRequest<DatasetStatistics>(API_ENDPOINTS.datasetAnalytics, { method: 'GET' });
  },

  getExplainableAi(): Promise<ApiResult<ExplainableAiPayload>> {
    return apiRequest<ExplainableAiPayload>(API_ENDPOINTS.explainableAi, { method: 'GET' });
  },

  getThreats(): Promise<ApiResult<ThreatRecord[]>> {
    return apiRequest<ThreatRecord[]>(API_ENDPOINTS.threats, { method: 'GET' });
  },
};
