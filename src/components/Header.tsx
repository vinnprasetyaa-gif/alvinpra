import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Menu,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { NavTab } from '../types/signvision';

interface HeaderProps {
  activeTab: NavTab;
  isApiConnected: boolean;
  isSyncing: boolean;
  onOpenMobileMenu: () => void;
  onOpenApiSettings: () => void;
  onRefreshData: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  workspace: 'Pengujian & Deteksi Rambu',
  experiments: 'Eksperimen Model & Confusion Matrix',
  history: 'Histori Pengujian & Ekspor Laporan',
  dataset: 'Dataset GTSRB & Manajemen Kelas',
};

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  isApiConnected,
  isSyncing,
  onOpenMobileMenu,
  onOpenApiSettings,
  onRefreshData,
}) => {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-800/90 bg-[#060913]/90 backdrop-blur-md">
      <div className="flex items-center justify-between gap-4 px-4 sm:px-6 h-16">
        {/* Left: Mobile menu + Breadcrumb title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="lg:hidden rounded-lg border border-slate-800 bg-[#0B1121] p-2 text-slate-300 hover:border-[#00F5FF]/50 hover:text-white"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="whitespace-nowrap">SignVision EV</span>
              <span aria-hidden="true">/</span>
              <span className="text-slate-300 truncate">{TAB_TITLES[activeTab]}</span>
            </div>
            <h1 className="font-display text-base sm:text-lg font-semibold text-white truncate">
              {TAB_TITLES[activeTab]}
            </h1>
          </div>
        </div>

        {/* Right: Connection Status & Settings Action */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
              isApiConnected
                ? 'border-[#00FF9D]/35 bg-[#00FF9D]/10 text-[#00FF9D]'
                : 'border-[#FFB800]/35 bg-[#FFB800]/10 text-[#FFB800]'
            }`}
          >
            {isApiConnected ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Google Sheets Aktif</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>Simulasi Lokal (GTSRB)</span>
              </>
            )}
          </div>

          {isApiConnected && (
            <button
              type="button"
              onClick={onRefreshData}
              disabled={isSyncing}
              aria-label="Muat ulang data Google Sheets"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-[#0B1121] text-xs font-medium text-slate-200 hover:border-[#00F5FF]/60 hover:text-[#00F5FF] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">Sinkronkan</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenApiSettings}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#00F5FF]/50 bg-[#00F5FF]/12 text-xs font-semibold text-[#00F5FF] hover:bg-[#00F5FF]/20 shadow-[0_0_16px_rgba(0,245,255,0.18)] transition-all whitespace-nowrap shrink-0"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Pengaturan API</span>
          </button>
        </div>
      </div>

      {/* Neon Amber Simulation Banner when API URL is not configured */}
      {!isApiConnected && (
        <div className="border-t border-[#FFB800]/30 bg-[#FFB800]/10 px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#FFD166]">
            <AlertTriangle className="h-4 w-4 text-[#FFB800] shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong className="font-semibold text-[#FFB800]">
                Mode Simulasi Lokal (Subset GTSRB)
              </strong>{' '}
              — URL Google Apps Script belum diatur. Seluruh fitur pengolahan citra HOG, SVM, dan Confusion Matrix tetap aktif dengan data contoh lokal.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenApiSettings}
            className="self-start sm:self-auto text-xs font-semibold text-[#FFB800] underline underline-offset-4 hover:text-white whitespace-nowrap shrink-0"
          >
            Hubungkan Google Sheets
          </button>
        </div>
      )}
    </header>
  );
};
