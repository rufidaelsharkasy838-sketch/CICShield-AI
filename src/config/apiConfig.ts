const STORAGE_API_URL_KEY = 'cicshield.api_base_url';

export const DEFAULT_API_BASE_URL = 'http://localhost:8000';
export const DEFAULT_API_TIMEOUT_MS = 30000;

export interface ApiEndpoints {
  health: string;
  overview: string;
  featureSchema: string;
  predict: string;
  modelPerformance: string;
  datasetAnalytics: string;
  explainableAi: string;
  explainPrediction: string;
  threats: string;
}

export const API_ENDPOINTS: ApiEndpoints = {
  health: '/health',
  overview: '/api/overview',
  featureSchema: '/api/features/schema',
  predict: '/api/predict',
  modelPerformance: '/api/models/performance',
  datasetAnalytics: '/api/dataset/analytics',
  explainableAi: '/api/xai/global',
  explainPrediction: '/api/xai/explain',
  threats: '/api/threats',
};

function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '');
}

export function getEnvApiBaseUrl(): string {
  const raw = import.meta.env.VITE_API_BASE_URL;
  const normalized = typeof raw === 'string' ? normalizeBaseUrl(raw) : '';
  return normalized.length > 0 ? normalized : DEFAULT_API_BASE_URL;
}

export function getConfiguredApiBaseUrl(): string {
  try {
    const override = window.localStorage.getItem(STORAGE_API_URL_KEY);
    if (override !== null && override.trim().length > 0) {
      return normalizeBaseUrl(override);
    }
  } catch {
    // Ignore storage access errors
  }
  return getEnvApiBaseUrl();
}

export function setConfiguredApiBaseUrl(url: string): void {
  const normalized = normalizeBaseUrl(url);
  try {
    if (normalized.length === 0) {
      window.localStorage.removeItem(STORAGE_API_URL_KEY);
    } else {
      window.localStorage.setItem(STORAGE_API_URL_KEY, normalized);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function getApiTimeoutMs(): number {
  const raw = import.meta.env.VITE_API_TIMEOUT_MS;
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed >= 1000) {
    return parsed;
  }
  return DEFAULT_API_TIMEOUT_MS;
}

export function buildApiUrl(path: string): string {
  const baseUrl = getConfiguredApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${normalizedPath}`;
}

export const API_CONFIG = {
  defaultBaseUrl: DEFAULT_API_BASE_URL,
  defaultTimeoutMs: DEFAULT_API_TIMEOUT_MS,
  getBaseUrl: getConfiguredApiBaseUrl,
  getEnvBaseUrl: getEnvApiBaseUrl,
  getTimeoutMs: getApiTimeoutMs,
  endpoints: API_ENDPOINTS,
} as const;
