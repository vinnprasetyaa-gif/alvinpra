import React from 'react';
import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  History,
  X,
} from 'lucide-react';
import { NavTab } from '../types/signvision';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  historyCount: number;
  classCount: number;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'workspace',
    label: 'Pengujian & Deteksi',
    sublabel: 'Pipeline HOG + SVM',
    icon: Activity,
  },
  {
    id: 'experiments',
    label: 'Eksperimen & Matriks',
    sublabel: 'Confusion Matrix & Metrik',
    icon: BarChart3,
  },
  {
    id: 'history',
    label: 'Histori & Laporan',
    sublabel: 'Verifikasi & Ekspor PDF/CSV',
    icon: History,
  },
  {
    id: 'dataset',
    label: 'Dataset GTSRB',
    sublabel: 'Manajemen Kelas Rambu',
    icon: Database,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
  historyCount,
  classCount,
}) => {
  const content = (
    <div className="flex h-full flex-col justify-between bg-[#070B16] border-r border-slate-800/90 w-64 select-none">
      <div>
        {/* Brand Block */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#00F5FF]/40 bg-[#00F5FF]/10 text-[#00F5FF] shadow-[0_0_16px_rgba(0,245,255,0.2)]">
              <Cpu className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-bold tracking-wide text-white truncate">
                SignVision EV
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                HUD Pengenalan Rambu
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="lg:hidden rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Navigasi utama" className="px-3 py-5 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const countText =
              item.id === 'history'
                ? `${historyCount}`
                : item.id === 'dataset'
                  ? `${classCount}`
                  : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-left transition-all duration-150 ${
                  isActive
                    ? 'bg-[#00F5FF]/12 text-[#00F5FF] border border-[#00F5FF]/40 shadow-[0_0_18px_rgba(0,245,255,0.14)]'
                    : 'text-slate-300 border border-transparent hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#00F5FF]' : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold leading-tight truncate">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {item.sublabel}
                  </div>
                </div>
                {countText !== null && (
                  <span
                    className={`font-mono tabular-nums text-xs ${
                      isActive ? 'text-[#00F5FF]' : 'text-slate-500'
                    }`}
                  >
                    {countText}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Academic Identity Footer */}
      <div className="p-4 m-3 rounded-lg border border-slate-800 bg-[#0B1121]/90 space-y-1.5">
        <div className="text-xs font-semibold text-slate-200">
          Matematika 3 · D4 Elektronika
        </div>
        <div className="text-xs font-mono tabular-nums text-[#00F5FF]">
          NRP 57 · Soal 15
        </div>
        <div className="text-[11px] text-slate-400 leading-relaxed">
          Metode: HOG + SVM + Confusion Matrix untuk sistem elektronika kendaraan.
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block lg:sticky lg:top-0 lg:h-screen shrink-0 no-print">
        {content}
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{content}</aside>
        </div>
      )}
    </>
  );
};
