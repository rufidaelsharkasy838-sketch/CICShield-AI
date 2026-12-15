import type { FeatureMetadata, FeatureSchemaConfig } from '../types';

/**
 * Configurable feature schema layer.
 *
 * IMPORTANT: This starter template provides standard network flow slot definitions
 * solely as a configurable input scaffold. Once the Kaggle training notebook exports
 * `feature_metadata.json` (or the FastAPI `/api/features/schema` endpoint is online),
 * the Live Prediction form dynamically adapts to the exact trained feature order,
 * validation bounds, and data types.
 */
export const DEFAULT_FEATURE_TEMPLATE: FeatureMetadata[] = [
  {
    key: 'destination_port',
    label: 'Destination Port',
    description: 'Target TCP/UDP port number for the network flow.',
    group: 'Flow Identity',
    inputType: 'integer',
    min: 0,
    max: 65535,
    step: 1,
    required: true,
  },
  {
    key: 'flow_duration',
    label: 'Flow Duration',
    description: 'Total duration of the bidirectional flow in microseconds.',
    group: 'Flow Timing',
    inputType: 'integer',
    unit: 'µs',
    min: 0,
    step: 1,
    required: true,
  },
  {
    key: 'total_fwd_packets',
    label: 'Total Forward Packets',
    description: 'Count of packets sent in the forward direction.',
    group: 'Packet Counts',
    inputType: 'integer',
    min: 0,
    step: 1,
    required: true,
  },
  {
    key: 'total_bwd_packets',
    label: 'Total Backward Packets',
    description: 'Count of packets sent in the backward direction.',
    group: 'Packet Counts',
    inputType: 'integer',
    min: 0,
    step: 1,
    required: true,
  },
  {
    key: 'fwd_packet_length_mean',
    label: 'Forward Packet Length Mean',
    description: 'Average payload/packet size in the forward direction.',
    group: 'Packet Lengths',
    inputType: 'float',
    unit: 'bytes',
    min: 0,
    step: 0.01,
    required: true,
  },
  {
    key: 'bwd_packet_length_mean',
    label: 'Backward Packet Length Mean',
    description: 'Average payload/packet size in the backward direction.',
    group: 'Packet Lengths',
    inputType: 'float',
    unit: 'bytes',
    min: 0,
    step: 0.01,
    required: true,
  },
  {
    key: 'flow_bytes_per_sec',
    label: 'Flow Bytes / s',
    description: 'Throughput rate in bytes per second across the flow.',
    group: 'Throughput & Rates',
    inputType: 'float',
    unit: 'B/s',
    min: 0,
    step: 0.01,
    required: true,
  },
  {
    key: 'flow_packets_per_sec',
    label: 'Flow Packets / s',
    description: 'Packet transmission rate per second across the flow.',
    group: 'Throughput & Rates',
    inputType: 'float',
    unit: 'pkt/s',
    min: 0,
    step: 0.01,
    required: true,
  },
  {
    key: 'flow_iat_mean',
    label: 'Flow IAT Mean',
    description: 'Mean inter-arrival time between consecutive packets.',
    group: 'Flow Timing',
    inputType: 'float',
    unit: 'µs',
    min: 0,
    step: 0.01,
    required: true,
  },
  {
    key: 'syn_flag_count',
    label: 'SYN Flag Count',
    description: 'Number of TCP packets observed with the SYN flag set.',
    group: 'TCP Flags',
    inputType: 'integer',
    min: 0,
    step: 1,
    required: true,
  },
  {
    key: 'ack_flag_count',
    label: 'ACK Flag Count',
    description: 'Number of TCP packets observed with the ACK flag set.',
    group: 'TCP Flags',
    inputType: 'integer',
    min: 0,
    step: 1,
    required: true,
  },
  {
    key: 'init_fwd_win_bytes',
    label: 'Init Forward Window Bytes',
    description: 'Initial TCP window size advertised in the forward direction.',
    group: 'TCP Flags',
    inputType: 'integer',
    unit: 'bytes',
    min: 0,
    step: 1,
    required: true,
  },
];

export const DEFAULT_FEATURE_SCHEMA: FeatureSchemaConfig = {
  schemaVersion: null,
  source: 'unconfigured_template',
  datasetName: 'CIC-IDS-Collection',
  featureCount: DEFAULT_FEATURE_TEMPLATE.length,
  features: DEFAULT_FEATURE_TEMPLATE,
  notes:
    'Configurable template schema. Connect FastAPI /api/features/schema or import feature_metadata.json from your Kaggle training notebook to bind the final feature set.',
};

export function parseCustomFeatureSchema(rawJson: string): FeatureSchemaConfig {
  const parsed = JSON.parse(rawJson) as unknown;

  if (Array.isArray(parsed)) {
    const features = normalizeFeatureArray(parsed);
    return {
      schemaVersion: 'custom-json',
      source: 'custom_imported',
      datasetName: 'CIC-IDS-Collection',
      featureCount: features.length,
      features,
    };
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.features)) {
      const features = normalizeFeatureArray(obj.features);
      return {
        schemaVersion: typeof obj.schemaVersion === 'string' ? obj.schemaVersion : 'custom-json',
        source: 'custom_imported',
        datasetName: typeof obj.datasetName === 'string' ? obj.datasetName : 'CIC-IDS-Collection',
        featureCount: features.length,
        features,
        notes: typeof obj.notes === 'string' ? obj.notes : undefined,
      };
    }
  }

  throw new Error('JSON must be a feature metadata array or an object containing a "features" array.');
}

function normalizeFeatureArray(items: unknown[]): FeatureMetadata[] {
  const normalized: FeatureMetadata[] = [];

  items.forEach((item, index) => {
    if (typeof item === 'string' && item.trim().length > 0) {
      const key = item.trim();
      normalized.push({
        key,
        label: key.replace(/_/g, ' '),
        description: `Numeric feature "${key}" imported from training metadata.`,
        group: 'Imported Features',
        inputType: 'float',
        step: 'any' as unknown as number,
        required: true,
      });
      return;
    }

    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const key = typeof rec.key === 'string' ? rec.key.trim() : typeof rec.name === 'string' ? rec.name.trim() : '';
      if (!key) {
        throw new Error(`Feature at index ${index} is missing a "key" or "name" property.`);
      }
      normalized.push({
        key,
        label: typeof rec.label === 'string' && rec.label.trim() ? rec.label.trim() : key.replace(/_/g, ' '),
        description:
          typeof rec.description === 'string' && rec.description.trim()
            ? rec.description.trim()
            : `Model input feature "${key}".`,
        group: typeof rec.group === 'string' && rec.group.trim() ? rec.group.trim() : 'Imported Features',
        inputType: rec.inputType === 'integer' || rec.dtype === 'int64' || rec.dtype === 'int32' ? 'integer' : 'float',
        unit: typeof rec.unit === 'string' ? rec.unit : undefined,
        min: typeof rec.min === 'number' ? rec.min : undefined,
        max: typeof rec.max === 'number' ? rec.max : undefined,
        step: typeof rec.step === 'number' ? rec.step : rec.inputType === 'integer' ? 1 : 0.01,
        required: rec.required !== false,
        defaultValue: rec.defaultValue !== undefined ? String(rec.defaultValue) : undefined,
      });
      return;
    }

    throw new Error(`Invalid feature definition at index ${index}.`);
  });

  if (normalized.length === 0) {
    throw new Error('Feature schema cannot be empty.');
  }

  return normalized;
}
