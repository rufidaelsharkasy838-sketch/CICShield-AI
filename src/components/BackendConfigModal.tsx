import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Link2, RefreshCw, Server, X } from 'lucide-react';
import { API_CONFIG, API_ENDPOINTS, getEnvApiBaseUrl } from '../config/apiConfig';
import { useBackendStatus } from '../hooks/useBackendStatus';

export function BackendConfigModal() {
  const { status, isChecking, isConfigModalOpen, closeConfigModal, updateBackendUrl, refreshStatus } =
    useBackendStatus();
  const [urlInput, setUrlInput] = useState(status.baseUrl);
  const [testFeedback, setTestFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (isConfigModalOpen) {
      setUrlInput(status.baseUrl);
      setTestFeedback(null);
    }
  }, [isConfigModalOpen, status.baseUrl]);

  if (!isConfigModalOpen) {
    return null;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next = await updateBackendUrl(urlInput);
    setTestFeedback(
      next.connected
        ? `Connected to ${next.baseUrl}${next.modelLoaded ? ' (model ready)' : ' (no model artifact loaded yet)'}.`
        : next.message
    );
  };

  const handleClear = async () => {
    setUrlInput('');
    await updateBackendUrl('');
    setTestFeedback('Cleared custom endpoint override. Reverted to environment configuration.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backend-config-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-[#17131B] border border-[#2F2538] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <Server className="h-4 w-4 text-[#C8203B]" aria-hidden="true" />
            <h2 id="backend-config-title" className="text-base font-semibold text-[#F3F1F5]">
              FastAPI Backend Connection
            </h2>
          </div>
          <button
            type="button"
            onClick={closeConfigModal}
            className="rounded-lg p-1.5 text-[#89838F] hover:text-[#F3F1F5] hover:bg-white/[0.05] transition-colors"
            aria-label="Close backend configuration dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label htmlFor="fastapi-base-url" className="block text-xs font-medium text-[#F3F1F5] mb-1.5">
              FastAPI Base URL
            </label>
            <div className="relative">
              <Link2
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#89838F]"
                aria-hidden="true"
              />
              <input
                id="fastapi-base-url"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={API_CONFIG.defaultBaseUrl}
                className="w-full rounded-lg bg-[#111019] border border-[#2D2436] pl-9 pr-3 py-2.5 text-sm font-mono text-[#F3F1F5] placeholder:text-[#89838F]/60 focus:outline-none focus:border-[#C8203B]"
              />
            </div>
            <p className="mt-1.5 text-xs text-[#89838F]">
              Environment default (<span className="font-mono">VITE_API_BASE_URL</span>):{' '}
              <span className="font-mono text-[#F3F1F5]">{getEnvApiBaseUrl()}</span>
              <span aria-hidden="true"> · </span>
              Timeout: <span className="font-mono text-[#F3F1F5]">{API_CONFIG.getTimeoutMs()}ms</span>
            </p>
          </div>

          <div className="rounded-lg bg-[#111019] border border-white/[0.06] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#F3F1F5]">Live Health Diagnostics</p>
              <span
                className={`text-[11px] font-mono ${
                  status.connected && status.modelLoaded
                    ? 'text-[#27D69B]'
                    : status.connected
                    ? 'text-[#F4B544]'
                    : 'text-[#FF3155]'
                }`}
              >
                {status.connected ? 'HTTP 200 OK' : 'Offline'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="flex items-center justify-between rounded bg-[#17131B] px-2.5 py-1.5 border border-white/[0.04]">
                <span className="text-[#89838F]">Binary Model</span>
                <span className={status.binaryModelLoaded ? 'text-[#27D69B] font-mono' : 'text-[#89838F] font-mono'}>
                  {status.binaryModelLoaded ? 'Loaded' : 'Unavailable'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#17131B] px-2.5 py-1.5 border border-white/[0.04]">
                <span className="text-[#89838F]">Multiclass Model</span>
                <span className={status.multiclassModelLoaded ? 'text-[#27D69B] font-mono' : 'text-[#89838F] font-mono'}>
                  {status.multiclassModelLoaded ? 'Loaded' : 'Unavailable'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#17131B] px-2.5 py-1.5 border border-white/[0.04]">
                <span className="text-[#89838F]">Feature Schema</span>
                <span className={status.featureSchemaLoaded ? 'text-[#27D69B] font-mono' : 'text-[#89838F] font-mono'}>
                  {status.featureSchemaLoaded ? 'Ready' : 'Missing'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded bg-[#17131B] px-2.5 py-1.5 border border-white/[0.04]">
                <span className="text-[#89838F]">Active Primary</span>
                <span className="text-[#F3F1F5] font-mono truncate max-w-[100px]">
                  {status.activeModelName ?? 'None'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-[#111019] border border-white/[0.06] p-3.5 space-y-2">
            <p className="text-xs font-medium text-[#F3F1F5]">Expected FastAPI Endpoints</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[11px] text-[#89838F]">
              <span>GET {API_ENDPOINTS.health}</span>
              <span>GET {API_ENDPOINTS.overview}</span>
              <span>GET {API_ENDPOINTS.featureSchema}</span>
              <span>POST {API_ENDPOINTS.predict}</span>
              <span>GET {API_ENDPOINTS.modelPerformance}</span>
              <span>GET {API_ENDPOINTS.datasetAnalytics}</span>
              <span>GET {API_ENDPOINTS.explainableAi}</span>
              <span>GET {API_ENDPOINTS.threats}</span>
            </div>
          </div>

          {testFeedback && (
            <div className="flex items-start gap-2 rounded-lg bg-[#111019] border border-[#2D2436] px-3.5 py-2.5 text-xs text-[#F3F1F5]">
              <CheckCircle2
                className={`h-4 w-4 shrink-0 mt-0.5 ${
                  status.connected ? 'text-[#27D69B]' : 'text-[#F4B544]'
                }`}
                aria-hidden="true"
              />
              <span>{testFeedback}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={handleClear}
              className="px-3 py-2 text-xs font-medium text-[#89838F] hover:text-[#F3F1F5] rounded-lg hover:bg-white/[0.04] transition-colors whitespace-nowrap"
            >
              Reset to Default
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshStatus()}
                disabled={isChecking}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#F3F1F5] bg-[#111019] border border-[#2E2538] rounded-lg hover:border-[#443552] transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                <span>Check Status</span>
              </button>
              <button
                type="submit"
                disabled={isChecking}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#C8203B] hover:bg-[#FF3155] rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                {isChecking ? 'Connecting...' : 'Save & Test'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
