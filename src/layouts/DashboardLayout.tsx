import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Database,
  Info,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Server,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import { NAV_ITEMS, type NavItemConfig } from '../config/navigation';
import { useBackendStatus } from '../hooks/useBackendStatus';
import { useLocalStorageState } from '../hooks/useLocalStorageState';
import { BackendConfigModal } from '../components/BackendConfigModal';
import { ConnectionIndicator } from '../components/StatusIndicator';

const ICON_MAP: Record<NavItemConfig['iconName'], typeof LayoutDashboard> = {
  LayoutDashboard,
  Activity,
  BarChart3,
  Database,
  BrainCircuit,
  ShieldAlert,
  Info,
};

export function DashboardLayout({ children }: { children: ReactNode }) {
  const [isCollapsed, setIsCollapsed] = useLocalStorageState<boolean>('cicshield.sidebar_collapsed', false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const location = useLocation();
  const { status, isChecking, openConfigModal, refreshStatus } = useBackendStatus();

  const currentRoute =
    NAV_ITEMS.find((item) =>
      item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
    ) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#0B0B10] text-[#F3F1F5] flex">
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs lg:hidden"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Collapsible Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#111019] border-r border-white/[0.07] transition-all duration-200 ${
          isCollapsed ? 'lg:w-[76px]' : 'lg:w-[264px]'
        } ${isMobileOpen ? 'translate-x-0 w-[264px]' : '-translate-x-full lg:translate-x-0'}`}
        aria-label="Primary sidebar navigation"
      >
        {/* Sidebar Brand */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-white/[0.07] shrink-0">
          <NavLink
            to="/"
            onClick={() => setIsMobileOpen(false)}
            className="flex items-center gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3155] rounded-lg"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#C8203B] to-[#7D1125] text-white crimson-glow-subtle">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            {(!isCollapsed || isMobileOpen) && (
              <div className="min-w-0">
                <p className="font-display text-base font-bold tracking-tight text-[#F3F1F5] whitespace-nowrap truncate">
                  CICShield AI
                </p>
                <p className="text-[11px] text-[#89838F] whitespace-nowrap truncate">
                  Network Intrusion Defense
                </p>
              </div>
            )}
          </NavLink>

          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-[#89838F] hover:text-[#F3F1F5] hover:bg-white/[0.05]"
            aria-label="Close navigation drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.iconName];
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setIsMobileOpen(false)}
                title={isCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3155] ${
                    isActive
                      ? 'bg-gradient-to-r from-[#C8203B]/20 to-[#C8203B]/5 text-[#F3F1F5] border border-[#C8203B]/45 crimson-glow-subtle'
                      : 'text-[#89838F] border border-transparent hover:text-[#F3F1F5] hover:bg-white/[0.03]'
                  } ${isCollapsed ? 'lg:justify-center lg:px-0' : ''}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 shrink-0 transition-colors ${
                        isActive ? 'text-[#FF3155]' : 'text-[#89838F] group-hover:text-[#F3F1F5]'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`whitespace-nowrap truncate ${
                        isCollapsed ? 'lg:hidden' : ''
                      }`}
                    >
                      {item.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer Controls */}
        <div className="p-3 border-t border-white/[0.07] space-y-2 shrink-0">
          {!isCollapsed || isMobileOpen ? (
            <button
              type="button"
              onClick={openConfigModal}
              className="w-full flex items-center justify-between gap-2 rounded-lg bg-[#17131B] border border-[#271F2E] px-3 py-2 text-left hover:border-[#3B2C47] transition-colors"
            >
              <div className="min-w-0">
                <ConnectionIndicator
                  connected={status.connected}
                  modelLoaded={status.modelLoaded}
                  isChecking={isChecking}
                  modelCount={status.availableModelSlots?.length}
                />
                <p className="mt-0.5 text-[11px] text-[#89838F] truncate">
                  {status.baseUrl ? status.baseUrl : 'FastAPI endpoint unset'}
                </p>
              </div>
              <Server className="h-3.5 w-3.5 shrink-0 text-[#89838F]" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={openConfigModal}
              title={status.message}
              aria-label="Inspect backend health status"
              className="w-full flex items-center justify-center rounded-lg bg-[#17131B] border border-[#271F2E] py-2.5 hover:border-[#3B2C47] transition-colors"
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  status.connected && status.modelLoaded
                    ? 'bg-[#27D69B]'
                    : status.connected
                    ? 'bg-[#F4B544]'
                    : 'bg-[#FF3155]'
                }`}
              />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="hidden lg:flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#89838F] hover:text-[#F3F1F5] hover:bg-white/[0.04] transition-colors"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          isCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]'
        }`}
      >
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#0B0B10]/90 backdrop-blur-md border-b border-white/[0.07] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-[#89838F] hover:text-[#F3F1F5] hover:bg-white/[0.05] transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#89838F]">
                <span className="hidden sm:inline whitespace-nowrap">CICShield AI</span>
                <span className="hidden sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="text-[#F3F1F5] font-medium truncate">
                  {currentRoute.shortTitle}
                </span>
              </div>
              <p className="hidden md:block text-[11px] text-[#89838F] truncate">
                Intelligent Network Intrusion Detection System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openConfigModal}
              title={status.message}
              aria-label={`Health check status: ${status.message}`}
              className={`hidden md:inline-flex items-center gap-2 rounded-lg border px-3 py-2 transition-colors whitespace-nowrap shrink-0 ${
                status.connected && status.modelLoaded
                  ? 'bg-[#27D69B]/10 border-[#27D69B]/30 hover:border-[#27D69B]/60'
                  : status.connected
                  ? 'bg-[#F4B544]/10 border-[#F4B544]/30 hover:border-[#F4B544]/60'
                  : 'bg-[#17131B] border-[#C8203B]/40 hover:border-[#FF3155]/70'
              }`}
            >
              <ConnectionIndicator
                connected={status.connected}
                modelLoaded={status.modelLoaded}
                isChecking={isChecking}
                modelCount={status.availableModelSlots?.length}
              />
            </button>

            <button
              type="button"
              onClick={() => void refreshStatus()}
              disabled={isChecking}
              title="Refresh backend connection status"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#17131B] border border-[#261E2D] px-3 py-2 text-xs font-medium text-[#F3F1F5] hover:border-[#3A2D45] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#89838F] ${isChecking ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={openConfigModal}
              className="inline-flex items-center gap-2 rounded-lg bg-[#C8203B] hover:bg-[#FF3155] px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Server className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{status.connected ? 'API Settings' : 'Connect Backend'}</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <BackendConfigModal />
    </div>
  );
}
