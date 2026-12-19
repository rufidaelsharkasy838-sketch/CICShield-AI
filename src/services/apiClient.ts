import { API_CONFIG, buildApiUrl } from '../config/apiConfig';
import type { ApiError } from '../types';

export interface ApiResult<T> {
  data: T | null;
  error: ApiError | null;
}

export function isBackendConfigured(): boolean {
  return API_CONFIG.getBaseUrl().length > 0;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResult<T>> {
  const baseUrl = API_CONFIG.getBaseUrl();

  if (!baseUrl) {
    return {
      data: null,
      error: {
        code: 'BACKEND_NOT_CONFIGURED',
        message: 'ML model not connected yet — waiting for trained model artifacts.',
        detail:
          'Configure VITE_API_BASE_URL or connect a running FastAPI inference server to populate live results.',
      },
    };
  }

  const controller = new AbortController();
  const timeoutMs = API_CONFIG.getTimeoutMs();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  const url = buildApiUrl(path);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers,
    });

    window.clearTimeout(timeoutId);

    if (!response.ok) {
      let detail = response.statusText;
      try {
        const errBody = (await response.json()) as {
          detail?: string | { message?: string; fieldErrors?: Record<string, string> };
          message?: string;
        };
        if (typeof errBody.detail === 'string') {
          detail = errBody.detail;
        } else if (errBody.detail && typeof errBody.detail === 'object') {
          detail = errBody.detail.message ?? JSON.stringify(errBody.detail);
        } else if (typeof errBody.message === 'string') {
          detail = errBody.message;
        }
      } catch {
        // Ignore JSON parse errors on non-OK responses
      }

      return {
        data: null,
        error: {
          code: 'HTTP_ERROR',
          status: response.status,
          message: `Backend returned HTTP ${response.status}`,
          detail,
        },
      };
    }

    try {
      const payload = (await response.json()) as T;
      return { data: payload, error: null };
    } catch {
      return {
        data: null,
        error: {
          code: 'INVALID_RESPONSE',
          message: 'Backend returned an invalid JSON payload.',
          detail: `Expected JSON response from ${url}.`,
        },
      };
    }
  } catch (err) {
    window.clearTimeout(timeoutId);

    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        data: null,
        error: {
          code: 'TIMEOUT',
          message: `Request timed out after ${Math.round(timeoutMs / 1000)}s.`,
          detail: `Target server: ${url}`,
        },
      };
    }

    return {
      data: null,
      error: {
        code: 'NETWORK_ERROR',
        message: 'Unable to reach the FastAPI inference service.',
        detail: err instanceof Error ? err.message : 'Network connection failed.',
      },
    };
  }
}
