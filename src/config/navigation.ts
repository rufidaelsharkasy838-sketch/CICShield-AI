export interface NavItemConfig {
  path: string;
  label: string;
  shortTitle: string;
  description: string;
  iconName:
    | 'LayoutDashboard'
    | 'Activity'
    | 'BarChart3'
    | 'Database'
    | 'BrainCircuit'
    | 'ShieldAlert'
    | 'Info';
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    path: '/',
    label: 'Overview',
    shortTitle: 'Security Overview',
    description: 'High-level intrusion detection posture, traffic distribution, and artifact readiness.',
    iconName: 'LayoutDashboard',
  },
  {
    path: '/live-prediction',
    label: 'Live Prediction',
    shortTitle: 'Live Traffic Prediction',
    description: 'Submit network flow features to the trained classifier and inspect verdict confidence.',
    iconName: 'Activity',
  },
  {
    path: '/model-performance',
    label: 'Model Performance',
    shortTitle: 'Model Performance Comparison',
    description: 'Benchmark accuracy, precision, recall, F1, ROC-AUC, and latency across classifiers.',
    iconName: 'BarChart3',
  },
  {
    path: '/dataset-analytics',
    label: 'Dataset Analytics',
    shortTitle: 'CIC-IDS-Collection Analytics',
    description: 'Explore class balance, attack taxonomy, feature distributions, and data hygiene.',
    iconName: 'Database',
  },
  {
    path: '/explainable-ai',
    label: 'Explainable AI',
    shortTitle: 'Explainable AI (SHAP)',
    description: 'Inspect global feature attribution and local prediction contribution breakdowns.',
    iconName: 'BrainCircuit',
  },
  {
    path: '/threat-investigation',
    label: 'Threat Investigation',
    shortTitle: 'Threat Investigation Workspace',
    description: 'Triage detected alerts, severity ratings, attack classifications, and feature evidence.',
    iconName: 'ShieldAlert',
  },
  {
    path: '/about',
    label: 'About Project',
    shortTitle: 'About CICShield AI',
    description: 'System architecture, dataset foundation, and university ML engineering stack.',
    iconName: 'Info',
  },
];
