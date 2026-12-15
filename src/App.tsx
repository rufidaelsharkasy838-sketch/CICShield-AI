import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BackendStatusProvider } from './hooks/useBackendStatus';
import { DashboardLayout } from './layouts/DashboardLayout';
import { AboutProjectPage } from './pages/AboutProjectPage';
import { DatasetAnalyticsPage } from './pages/DatasetAnalyticsPage';
import { ExplainableAIPage } from './pages/ExplainableAIPage';
import { LivePredictionPage } from './pages/LivePredictionPage';
import { ModelPerformancePage } from './pages/ModelPerformancePage';
import { OverviewPage } from './pages/OverviewPage';
import { ThreatInvestigationPage } from './pages/ThreatInvestigationPage';

export default function App() {
  return (
    <BrowserRouter>
      <BackendStatusProvider>
        <DashboardLayout>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/live-prediction" element={<LivePredictionPage />} />
            <Route path="/model-performance" element={<ModelPerformancePage />} />
            <Route path="/dataset-analytics" element={<DatasetAnalyticsPage />} />
            <Route path="/explainable-ai" element={<ExplainableAIPage />} />
            <Route path="/threat-investigation" element={<ThreatInvestigationPage />} />
            <Route path="/about" element={<AboutProjectPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </DashboardLayout>
      </BackendStatusProvider>
    </BrowserRouter>
  );
}
