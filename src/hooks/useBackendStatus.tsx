import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getConfiguredApiBaseUrl, setConfiguredApiBaseUrl } from '../config/apiConfig';
import { cicshieldApi } from '../services/cicshieldApi';
import type { BackendHealthStatus } from '../types';

interface BackendStatusContextValue {
  status: BackendHealthStatus;
  isChecking: boolean;
  isConfigModalOpen: boolean;
  openConfigModal: () => void;
  closeConfigModal: () => void;
  refreshStatus: () => Promise<BackendHealthStatus>;
  updateBackendUrl: (url: string) => Promise<BackendHealthStatus>;
}

const INITIAL_STATUS: BackendHealthStatus = {
  connected: false,
  baseUrl: getConfiguredApiBaseUrl(),
  modelLoaded: false,
  binaryModelLoaded: false,
  multiclassModelLoaded: false,
  featureSchemaLoaded: false,
  activeModelName: null,
  availableModelSlots: [],
  message: 'Waiting for trained model artifacts',
  checkedAt: null,
};

const BackendStatusContext = createContext<BackendStatusContextValue | undefined>(undefined);

export function BackendStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<BackendHealthStatus>(INITIAL_STATUS);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState<boolean>(false);

  const refreshStatus = useCallback(async () => {
    setIsChecking(true);
    const next = await cicshieldApi.checkHealth();
    setStatus(next);
    setIsChecking(false);
    return next;
  }, []);

  const updateBackendUrl = useCallback(
    async (url: string) => {
      setConfiguredApiBaseUrl(url);
      return refreshStatus();
    },
    [refreshStatus]
  );

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  return (
    <BackendStatusContext.Provider
      value={{
        status,
        isChecking,
        isConfigModalOpen,
        openConfigModal: () => setIsConfigModalOpen(true),
        closeConfigModal: () => setIsConfigModalOpen(false),
        refreshStatus,
        updateBackendUrl,
      }}
    >
      {children}
    </BackendStatusContext.Provider>
  );
}

export function useBackendStatus(): BackendStatusContextValue {
  const ctx = useContext(BackendStatusContext);
  if (!ctx) {
    throw new Error('useBackendStatus must be used within a BackendStatusProvider.');
  }
  return ctx;
}
