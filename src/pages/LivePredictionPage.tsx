import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileCode2,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ConfidenceBreakdownChart } from '../charts/ConfidenceBreakdownChart';
import { LocalContributionChart } from '../charts/FeatureImportanceChart';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { SeverityLabel, VerdictIndicator } from '../components/StatusIndicator';
import { DEFAULT_FEATURE_SCHEMA, parseCustomFeatureSchema } from '../config/featureSchema';
import { useBackendStatus } from '../hooks/useBackendStatus';
import { cicshieldApi } from '../services/cicshieldApi';
import type { ApiError, FeatureMetadata, FeatureSchemaConfig, PredictionResponse } from '../types';

type FormValues = Record<string, string>;
type FormErrors = Record<string, string>;

export function LivePredictionPage() {
  const { status, openConfigModal } = useBackendStatus();

  const [schema, setSchema] = useState<FeatureSchemaConfig>(DEFAULT_FEATURE_SCHEMA);
  const [isSchemaLoading, setIsSchemaLoading] = useState<boolean>(false);
  const [schemaSyncMessage, setSchemaSyncMessage] = useState<string | null>(null);

  const [values, setValues] = useState<FormValues>(() => buildInitialValues(DEFAULT_FEATURE_SCHEMA.features));
  const [errors, setErrors] = useState<FormErrors>({});
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedGroup, setSelectedGroup] = useState<string>('All');
  const [selectedModelId, setSelectedModelId] = useState<string>('auto');

  const [isPredicting, setIsPredicting] = useState<boolean>(false);
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [predictError, setPredictError] = useState<ApiError | null>(null);
  const [formValidationMessage, setFormValidationMessage] = useState<string | null>(null);

  const [isSchemaModalOpen, setIsSchemaModalOpen] = useState<boolean>(false);
  const [rawSchemaJson, setRawSchemaJson] = useState<string>('');
  const [schemaImportError, setSchemaImportError] = useState<string | null>(null);

  // Sync schema automatically when backend becomes connected
  useEffect(() => {
    if (!status.connected) {
      return;
    }
    let active = true;
    const syncFromBackend = async () => {
      setIsSchemaLoading(true);
      const res = await cicshieldApi.getFeatureSchema();
      if (!active) return;
      if (res.data && res.data.features && res.data.features.length > 0) {
        const nextSchema: FeatureSchemaConfig = {
          ...res.data,
          source: 'backend_metadata',
        };
        setSchema(nextSchema);
        setValues(buildInitialValues(nextSchema.features));
        setErrors({});
        setSchemaSyncMessage(`Loaded ${nextSchema.features.length} features from backend metadata.`);
      }
      setIsSchemaLoading(false);
    };
    void syncFromBackend();
    return () => {
      active = false;
    };
  }, [status.connected, status.baseUrl, status.modelLoaded]);

  const groups = useMemo(() => {
    const unique = Array.from(new Set(schema.features.map((f) => f.group)));
    return ['All', ...unique];
  }, [schema.features]);

  const filteredFeatures = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schema.features.filter((f) => {
      const matchesGroup = selectedGroup === 'All' || f.group === selectedGroup;
      const matchesQuery =
        q.length === 0 ||
        f.label.toLowerCase().includes(q) ||
        f.key.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q);
      return matchesGroup && matchesQuery;
    });
  }, [schema.features, searchQuery, selectedGroup]);

  const validateSingleFeature = (feature: FeatureMetadata, raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return feature.required !== false ? 'Value is required.' : null;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return 'Must be a valid numeric value.';
    }
    if (feature.inputType === 'integer' && !Number.isInteger(parsed)) {
      return 'Must be a whole integer.';
    }
    if (feature.min !== undefined && parsed < feature.min) {
      return `Must be >= ${feature.min}.`;
    }
    if (feature.max !== undefined && parsed > feature.max) {
      return `Must be <= ${feature.max}.`;
    }
    return null;
  };

  const handleFieldChange = (feature: FeatureMetadata, nextVal: string) => {
    setValues((prev) => ({ ...prev, [feature.key]: nextVal }));
    const fieldError = validateSingleFeature(feature, nextVal);
    setErrors((prev) => {
      const updated = { ...prev };
      if (fieldError) {
        updated[feature.key] = fieldError;
      } else {
        delete updated[feature.key];
      }
      return updated;
    });
  };

  const handleReset = () => {
    setValues(buildInitialValues(schema.features));
    setErrors({});
    setPrediction(null);
    setPredictError(null);
    setFormValidationMessage(null);
  };

  const handleInitializeZeros = () => {
    const zeroMap: FormValues = {};
    for (const f of schema.features) {
      zeroMap[f.key] = '0';
    }
    setValues(zeroMap);
    setErrors({});
    setFormValidationMessage(null);
  };

  const handleSyncSchema = async () => {
    setIsSchemaLoading(true);
    setSchemaSyncMessage(null);
    const res = await cicshieldApi.getFeatureSchema();
    if (res.data && res.data.features && res.data.features.length > 0) {
      const nextSchema: FeatureSchemaConfig = {
        ...res.data,
        source: 'backend_metadata',
      };
      setSchema(nextSchema);
      setValues(buildInitialValues(nextSchema.features));
      setErrors({});
      setSchemaSyncMessage(`Synced ${nextSchema.features.length} features from FastAPI.`);
    } else {
      setSchemaSyncMessage(
        res.error?.message ?? 'Backend feature schema endpoint not available yet.'
      );
    }
    setIsSchemaLoading(false);
  };

  const handleImportSchema = () => {
    setSchemaImportError(null);
    try {
      const parsed = parseCustomFeatureSchema(rawSchemaJson);
      setSchema(parsed);
      setValues(buildInitialValues(parsed.features));
      setErrors({});
      setPrediction(null);
      setPredictError(null);
      setSelectedGroup('All');
      setSchemaSyncMessage(`Loaded ${parsed.features.length} custom features from imported metadata.`);
      setIsSchemaModalOpen(false);
    } catch (err) {
      setSchemaImportError(err instanceof Error ? err.message : 'Unable to parse schema JSON.');
    }
  };

  const handlePredict = async (e: FormEvent) => {
    e.preventDefault();
    setPredictError(null);

    const validationErrors: FormErrors = {};
    const numericFeatures: Record<string, number> = {};

    for (const feature of schema.features) {
      const raw = values[feature.key] ?? '';
      const err = validateSingleFeature(feature, raw);
      if (err) {
        validationErrors[feature.key] = err;
      } else if (raw.trim() !== '') {
        numericFeatures[feature.key] = Number(raw);
      }
    }

    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setFormValidationMessage(
        `Please resolve ${Object.keys(validationErrors).length} invalid input field(s) before running inference.`
      );
      return;
    }

    setFormValidationMessage(null);
    setIsPredicting(true);
    setPrediction(null);

    const res = await cicshieldApi.predictTraffic({
      modelId: selectedModelId === 'auto' ? undefined : selectedModelId,
      features: numericFeatures,
      metadata: {
        source: 'cicshield-web-console',
        submittedAt: new Date().toISOString(),
      },
    });

    setIsPredicting(false);

    if (res.error) {
      setPredictError(res.error);
      return;
    }

    if (res.data) {
      setPrediction(res.data);
    }
  };

  const invalidCount = Object.keys(errors).length;
  const filledCount = schema.features.filter((f) => (values[f.key] ?? '').trim() !== '').length;

  const isModelDisconnected =
    !status.connected ||
    !status.modelLoaded ||
    predictError?.code === 'BACKEND_NOT_CONFIGURED';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-2 border-b border-white/[0.06]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F3F1F5]">
            Live Network Traffic Prediction
          </h1>
          <p className="mt-1 text-sm text-[#89838F] max-w-2xl">
            Configure network flow feature vectors, validate constraints, and query the FastAPI inference service for real-time intrusion classification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setRawSchemaJson(JSON.stringify(schema, null, 2));
              setSchemaImportError(null);
              setIsSchemaModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#27202E] px-3.5 py-2 text-xs font-medium text-[#F3F1F5] hover:border-[#3D3048] transition-colors whitespace-nowrap"
          >
            <FileCode2 className="h-3.5 w-3.5 text-[#89838F]" aria-hidden="true" />
            <span>Configure Feature Schema</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSyncSchema()}
            disabled={isSchemaLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#27202E] px-3.5 py-2 text-xs font-medium text-[#F3F1F5] hover:border-[#3D3048] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#89838F] ${isSchemaLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Sync Backend Schema</span>
          </button>
        </div>
      </div>

      {/* Three-column workspace: Left Inputs | Center Result | Right Details & Confidence */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT PANEL: Configurable Input Controls */}
        <Card
          title="Flow Feature Vector"
          subtitle={`${
            schema.source === 'backend_metadata'
              ? 'Synced from FastAPI metadata'
              : schema.source === 'custom_imported'
              ? 'Custom imported schema'
              : 'Configurable schema template — awaiting Kaggle metadata'
          } · ${filledCount}/${schema.features.length} filled`}
          className="xl:col-span-4"
          noPadding
        >
          <form onSubmit={handlePredict} noValidate>
            {/* Filter & Search Toolbar */}
            <div className="p-4 border-b border-white/[0.06] space-y-3 bg-[#111019]/60">
              <div className="relative">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#89838F]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter features by name or key..."
                  aria-label="Filter network traffic features"
                  className="w-full rounded-lg bg-[#0B0B10] border border-[#271F2E] pl-9 pr-3 py-2 text-xs text-[#F3F1F5] placeholder:text-[#89838F]/70 focus:outline-none focus:border-[#C8203B]"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <label htmlFor="model-mode-select" className="text-[11px] font-medium text-[#89838F] shrink-0">
                  Classifier Mode
                </label>
                <select
                  id="model-mode-select"
                  value={selectedModelId}
                  onChange={(e) => setSelectedModelId(e.target.value)}
                  className="flex-1 rounded-lg bg-[#0B0B10] border border-[#271F2E] px-2.5 py-1.5 text-xs text-[#F3F1F5] focus:outline-none focus:border-[#C8203B]"
                >
                  <option value="auto">Auto (Binary Screening + Multiclass)</option>
                  {(status.availableModelSlots && status.availableModelSlots.length > 0
                    ? status.availableModelSlots
                    : [
                        { modelId: 'multiclass', modelName: 'LightGBM (Multiclass)', taskType: 'multiclass' },
                        { modelId: 'binary', modelName: 'LightGBM (Binary)', taskType: 'binary' },
                      ]
                  ).map((slot) => (
                    <option key={slot.modelId} value={slot.modelId}>
                      {slot.modelName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {groups.map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setSelectedGroup(grp)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      selectedGroup === grp
                        ? 'bg-[#C8203B] text-white'
                        : 'bg-[#17131B] text-[#89838F] hover:text-[#F3F1F5] border border-white/[0.06]'
                    }`}
                  >
                    {grp}
                  </button>
                ))}
              </div>

              {schemaSyncMessage && (
                <p className="text-[11px] text-[#89838F]">{schemaSyncMessage}</p>
              )}
            </div>

            {/* Feature Inputs List */}
            <div className="max-h-[540px] overflow-y-auto p-4 space-y-3.5">
              {isSchemaLoading ? (
                <SkeletonBlock rows={6} />
              ) : filteredFeatures.length === 0 ? (
                <EmptyState
                  compact
                  icon={<SlidersHorizontal className="h-5 w-5" />}
                  title="No matching features"
                  description="Adjust your search query or group filter to display configurable flow features."
                />
              ) : (
                filteredFeatures.map((feature) => {
                  const errMsg = errors[feature.key];
                  const inputId = `feat-${feature.key}`;
                  return (
                    <div key={feature.key} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={inputId}
                          className="text-xs font-medium text-[#F3F1F5] flex items-center gap-1.5"
                        >
                          <span>{feature.label}</span>
                          {feature.required !== false && (
                            <span className="text-[#FF3155]" aria-hidden="true">
                              *
                            </span>
                          )}
                        </label>
                        <span className="font-mono text-[11px] text-[#89838F]">
                          {feature.key}
                          {feature.unit ? ` · ${feature.unit}` : ''}
                        </span>
                      </div>

                      <input
                        id={inputId}
                        type="number"
                        inputMode="decimal"
                        step={feature.step ?? 'any'}
                        min={feature.min}
                        max={feature.max}
                        value={values[feature.key] ?? ''}
                        onChange={(e) => handleFieldChange(feature, e.target.value)}
                        placeholder={`Enter ${feature.inputType}${
                          feature.min !== undefined ? ` (>= ${feature.min})` : ''
                        }`}
                        aria-invalid={Boolean(errMsg)}
                        aria-describedby={errMsg ? `${inputId}-err` : `${inputId}-desc`}
                        className={`w-full rounded-lg bg-[#111019] border px-3 py-2 text-sm font-mono tabular-nums text-[#F3F1F5] placeholder:text-[#89838F]/50 focus:outline-none transition-colors ${
                          errMsg
                            ? 'border-[#FF3155] focus:border-[#FF3155]'
                            : 'border-[#271F2E] focus:border-[#C8203B]'
                        }`}
                      />

                      {errMsg ? (
                        <p id={`${inputId}-err`} className="text-[11px] text-[#FF3155]">
                          {errMsg}
                        </p>
                      ) : (
                        <p id={`${inputId}-desc`} className="text-[11px] text-[#89838F]">
                          {feature.description}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Action Footer */}
            <div className="p-4 border-t border-white/[0.06] bg-[#111019]/80 space-y-3">
              {formValidationMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-[#C8203B]/10 border border-[#FF3155]/35 px-3 py-2 text-xs text-[#FF3155]"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formValidationMessage}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={isPredicting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#2B2233] px-3 py-2.5 text-xs font-medium text-[#89838F] hover:text-[#F3F1F5] hover:border-[#3E3149] transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleInitializeZeros}
                    disabled={isPredicting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#2B2233] px-3 py-2.5 text-xs font-medium text-[#89838F] hover:text-[#F3F1F5] hover:border-[#3E3149] transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <span>Fill 0s</span>
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  {invalidCount > 0 && (
                    <span className="text-xs text-[#FF3155] tabular-nums">
                      {invalidCount} invalid
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={isPredicting}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#C8203B] hover:bg-[#FF3155] px-5 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap crimson-glow-subtle disabled:opacity-60"
                  >
                    {isPredicting ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Analyzing Flow...</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Predict Traffic</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </Card>

        {/* CENTER PANEL: Visually Prominent Prediction Result */}
        <Card
          title="Prediction Verdict"
          subtitle="Real-time classifier inference output"
          className={`xl:col-span-4 2xl:col-span-5 ${
            prediction?.verdict === 'Attack'
              ? 'border-[#FF3155]/60 crimson-glow'
              : prediction?.verdict === 'Benign'
              ? 'border-[#27D69B]/50'
              : 'border-[#C8203B]/30'
          }`}
        >
          {isPredicting ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="h-16 w-16 rounded-2xl bg-[#111019] border border-[#C8203B]/40 flex items-center justify-center">
                <Loader2 className="h-7 w-7 text-[#FF3155] animate-spin" />
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-[#F3F1F5]">
                  Running Inference Request
                </p>
                <p className="text-xs text-[#89838F]">
                  Sending validated feature vector to FastAPI prediction endpoint...
                </p>
              </div>
              <SkeletonBlock className="h-24 w-full mt-2" />
            </div>
          ) : predictError && predictError.code !== 'BACKEND_NOT_CONFIGURED' ? (
            <div className="py-10 px-4 rounded-xl bg-[#111019] border border-[#FF3155]/40 text-center space-y-3">
              <div className="mx-auto h-12 w-12 rounded-xl bg-[#C8203B]/15 border border-[#C8203B]/40 flex items-center justify-center text-[#FF3155]">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-[#F3F1F5]">
                {predictError.message}
              </h3>
              {predictError.detail && (
                <p className="text-xs text-[#89838F] max-w-sm mx-auto leading-relaxed">
                  {predictError.detail}
                </p>
              )}
              {!status.connected && (
                <p className="text-xs font-medium text-[#F4B544] pt-1">
                  ML model not connected yet — waiting for trained model artifacts.
                </p>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={openConfigModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#2F2538] px-3.5 py-2 text-xs font-medium text-[#F3F1F5] hover:border-[#C8203B] transition-colors"
                >
                  <Server className="h-3.5 w-3.5 text-[#C8203B]" />
                  <span>Check Backend Settings</span>
                </button>
              </div>
            </div>
          ) : prediction ? (
            <div className="space-y-6">
              {/* Primary Verdict Banner */}
              <div
                className={`rounded-xl p-6 text-center border ${
                  prediction.verdict === 'Attack'
                    ? 'bg-gradient-to-b from-[#C8203B]/20 to-[#111019] border-[#FF3155]/45'
                    : 'bg-gradient-to-b from-[#27D69B]/15 to-[#111019] border-[#27D69B]/40'
                }`}
              >
                <div
                  className={`mx-auto h-14 w-14 rounded-2xl flex items-center justify-center border mb-4 ${
                    prediction.verdict === 'Attack'
                      ? 'bg-[#C8203B]/20 border-[#FF3155]/50 text-[#FF3155]'
                      : 'bg-[#27D69B]/15 border-[#27D69B]/40 text-[#27D69B]'
                  }`}
                >
                  {prediction.verdict === 'Attack' ? (
                    <ShieldAlert className="h-7 w-7" />
                  ) : (
                    <ShieldCheck className="h-7 w-7" />
                  )}
                </div>

                <div className="flex justify-center mb-2">
                  <VerdictIndicator verdict={prediction.verdict} />
                </div>

                <h3 className="font-display text-2xl font-bold text-[#F3F1F5] tracking-tight">
                  {prediction.predictedClass}
                </h3>

                <div className="mt-4 pt-4 border-t border-white/[0.07] grid grid-cols-2 gap-4 text-left">
                  <div>
                    <p className="text-[11px] text-[#89838F]">Confidence Score</p>
                    <p className="mt-0.5 font-mono text-xl font-semibold text-[#F3F1F5] tabular-nums">
                      {(prediction.confidence * 100).toFixed(2)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#89838F]">Severity</p>
                    <div className="mt-1.5">
                      {prediction.severity ? (
                        <SeverityLabel severity={prediction.severity} />
                      ) : (
                        <span className="text-xs text-[#89838F]">Not specified</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Execution Metadata */}
              <dl className="divide-y divide-white/[0.06] text-xs">
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#89838F]">Model Artifact</dt>
                  <dd className="font-mono text-[#F3F1F5]">{prediction.modelName}</dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#89838F]">Prediction ID</dt>
                  <dd className="font-mono text-[#F3F1F5] truncate max-w-[180px]">
                    {prediction.predictionId}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#89838F]">Inference Latency</dt>
                  <dd className="font-mono text-[#F3F1F5] tabular-nums">
                    {prediction.inferenceTimeMs !== undefined
                      ? `${prediction.inferenceTimeMs.toFixed(2)} ms`
                      : 'Unavailable'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-3">
                  <dt className="text-[#89838F]">Evaluated At</dt>
                  <dd className="font-mono text-[#89838F] tabular-nums">
                    {new Date(prediction.timestamp).toLocaleTimeString()}
                  </dd>
                </div>
              </dl>

              {prediction.explanationSummary && (
                <div className="rounded-lg bg-[#111019] border border-white/[0.06] p-3.5">
                  <p className="text-xs font-medium text-[#F3F1F5] mb-1">Verdict Rationale</p>
                  <p className="text-xs text-[#89838F] leading-relaxed">
                    {prediction.explanationSummary}
                  </p>
                </div>
              )}
            </div>
          ) : isModelDisconnected ? (
            <div className="py-10 px-5 rounded-xl bg-gradient-to-b from-[#111019] to-[#0B0B10] border border-dashed border-[#C8203B]/45 text-center space-y-4">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-[#17131B] border border-[#C8203B]/35 flex items-center justify-center text-[#FF3155] crimson-glow-subtle">
                <Server className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#F3F1F5]">
                  ML model not connected yet — waiting for trained model artifacts.
                </h3>
                <p className="text-xs text-[#89838F] leading-relaxed max-w-sm mx-auto">
                  No simulated predictions are generated. Complete your feature inputs on the left and connect your FastAPI server serving the Kaggle-trained classifier to receive real predictions.
                </p>
              </div>
              <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={openConfigModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8203B] hover:bg-[#FF3155] px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                >
                  <Server className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Connect FastAPI Backend</span>
                </button>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5 text-[#27D69B]" />}
              title="Ready for Live Inference"
              description="Backend model artifacts are loaded. Validate your network flow feature inputs and click Predict Traffic to classify the flow."
              artifactHint="POST /api/predict"
            />
          )}
        </Card>

        {/* RIGHT PANEL: Prediction Details & Confidence Visualization */}
        <div className="xl:col-span-4 2xl:col-span-3 space-y-5">
          <Card
            title="Class Confidence"
            subtitle="Probability distribution across target labels"
          >
            <ConfidenceBreakdownChart probabilities={prediction?.probabilities} />
          </Card>

          <Card
            title="Local Feature Impact"
            subtitle="Top SHAP attributions for this flow"
          >
            <LocalContributionChart
              contributions={prediction?.topContributions}
              emptyTitle="No local attributions yet"
              emptyDescription="Once a live prediction is returned with SHAP values, feature impact bars will render here."
            />
          </Card>

          <Card
            title="Payload Readiness"
            subtitle="Vector summary before submission"
          >
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[#89838F]">Active Schema Features</dt>
                <dd className="font-mono text-[#F3F1F5] tabular-nums">{schema.features.length}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#89838F]">Completed Inputs</dt>
                <dd className="font-mono text-[#F3F1F5] tabular-nums">{filledCount}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#89838F]">Validation Errors</dt>
                <dd
                  className={`font-mono tabular-nums ${
                    invalidCount > 0 ? 'text-[#FF3155]' : 'text-[#27D69B]'
                  }`}
                >
                  {invalidCount}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>

      {/* Configurable Feature Schema Import Modal */}
      {isSchemaModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="schema-modal-title"
        >
          <div className="w-full max-w-2xl rounded-xl bg-[#17131B] border border-[#2F2538] shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-[#C8203B]" aria-hidden="true" />
                <h2 id="schema-modal-title" className="text-base font-semibold text-[#F3F1F5]">
                  Configure Feature Schema (Kaggle Metadata JSON)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsSchemaModalOpen(false)}
                className="rounded-lg p-1.5 text-[#89838F] hover:text-[#F3F1F5] hover:bg-white/[0.05]"
                aria-label="Close schema modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-[#89838F] leading-relaxed">
                Paste a JSON array of feature names (e.g. <span className="font-mono text-[#F3F1F5]">["flow_duration", "fwd_pkt_len_mean"]</span>) or a full <span className="font-mono text-[#F3F1F5]">feature_metadata.json</span> object exported from your Kaggle notebook.
              </p>

              <textarea
                value={rawSchemaJson}
                onChange={(e) => setRawSchemaJson(e.target.value)}
                rows={12}
                aria-label="Feature schema JSON"
                className="w-full rounded-lg bg-[#0B0B10] border border-[#2B2233] p-3 font-mono text-xs text-[#F3F1F5] focus:outline-none focus:border-[#C8203B]"
              />

              {schemaImportError && (
                <p className="text-xs text-[#FF3155]">{schemaImportError}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    setSchema(DEFAULT_FEATURE_SCHEMA);
                    setValues(buildInitialValues(DEFAULT_FEATURE_SCHEMA.features));
                    setErrors({});
                    setIsSchemaModalOpen(false);
                  }}
                  className="px-3 py-2 text-xs font-medium text-[#89838F] hover:text-[#F3F1F5] rounded-lg hover:bg-white/[0.04]"
                >
                  Restore Default Template
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSchemaModalOpen(false)}
                    className="px-3.5 py-2 text-xs font-medium text-[#F3F1F5] bg-[#111019] border border-[#2D2436] rounded-lg hover:border-[#42354E]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleImportSchema}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#C8203B] hover:bg-[#FF3155] rounded-lg transition-colors"
                  >
                    Apply Feature Schema
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function buildInitialValues(features: FeatureMetadata[]): FormValues {
  const initial: FormValues = {};
  for (const feature of features) {
    initial[feature.key] = feature.defaultValue ?? '';
  }
  return initial;
}
