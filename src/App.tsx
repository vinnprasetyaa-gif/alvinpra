import { useCallback, useEffect, useState } from 'react';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { DatasetView } from './components/DatasetView';
import { ExperimentsView } from './components/ExperimentsView';
import { Header } from './components/Header';
import { HistoryView } from './components/HistoryView';
import { Sidebar } from './components/Sidebar';
import { WorkspaceView } from './components/WorkspaceView';
import {
  applyLocalAction,
  DEFAULT_API_URL,
  fetchGoogleSheetsData,
  getStoredApiUrl,
  isApiUrlValid,
  loadLocalSimulationDb,
  PostActionPayload,
  postGoogleSheetsAction,
  resetLocalSimulationDb,
  saveStoredApiUrl,
} from './services/sheetsApi';
import {
  DatasetRambu,
  EvaluasiModel,
  HistoriPengujian,
  NavTab,
  SvmKernel,
} from './types/signvision';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('workspace');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);

  const [apiUrl, setApiUrl] = useState<string>(() => getStoredApiUrl());
  const isApiConnected = isApiUrlValid(apiUrl);

  const [histori, setHistori] = useState<HistoriPengujian[]>(() => loadLocalSimulationDb().histori);
  const [dataset, setDataset] = useState<DatasetRambu[]>(() => loadLocalSimulationDb().dataset);
  const [evaluasi, setEvaluasi] = useState<EvaluasiModel[]>(() => loadLocalSimulationDb().evaluasi);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [apiError, setApiError] = useState<string>('');

  const syncFromApi = useCallback(async (targetUrl: string) => {
    if (!isApiUrlValid(targetUrl)) {
      const local = loadLocalSimulationDb();
      setHistori(local.histori);
      setDataset(local.dataset);
      setEvaluasi(local.evaluasi);
      setApiError('');
      return;
    }

    setIsSyncing(true);
    setApiError('');
    try {
      const data = await fetchGoogleSheetsData(targetUrl);
      setHistori(data.histori);
      setDataset(data.dataset);
      setEvaluasi(data.evaluasi);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil data dari Google Apps Script API.'
      );
      throw err;
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (isApiUrlValid(apiUrl)) {
      syncFromApi(apiUrl).catch(() => {
        // Fallback to local data already hydrated in state
      });
    }
  }, [apiUrl, syncFromApi]);

  const dispatchAction = async (payload: PostActionPayload) => {
    setIsSaving(true);
    setApiError('');
    try {
      if (isApiUrlValid(apiUrl)) {
        const res = await postGoogleSheetsAction(apiUrl, payload);
        if (Array.isArray(res.histori)) setHistori(res.histori);
        if (Array.isArray(res.dataset)) setDataset(res.dataset);
        if (Array.isArray(res.evaluasi)) setEvaluasi(res.evaluasi);
      } else {
        const { db } = applyLocalAction({ histori, dataset, evaluasi }, payload);
        setHistori(db.histori);
        setDataset(db.dataset);
        setEvaluasi(db.evaluasi);
      }
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim aksi ke Google Sheets API.'
      );
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveApiUrl = async (newUrl: string) => {
    const target = newUrl.trim() || DEFAULT_API_URL;
    if (isApiUrlValid(target)) {
      await syncFromApi(target);
    } else {
      const local = loadLocalSimulationDb();
      setHistori(local.histori);
      setDataset(local.dataset);
      setEvaluasi(local.evaluasi);
    }
    saveStoredApiUrl(target);
    setApiUrl(target);
  };

  const handleResetLocalData = () => {
    const fresh = resetLocalSimulationDb();
    saveStoredApiUrl(DEFAULT_API_URL);
    setApiUrl(DEFAULT_API_URL);
    setHistori(fresh.histori);
    setDataset(fresh.dataset);
    setEvaluasi(fresh.evaluasi);
    setApiError('');
  };

  return (
    <div className="min-h-screen flex bg-[#060913] text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        historyCount={histori.length}
        classCount={dataset.length}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activeTab={activeTab}
          isApiConnected={isApiConnected}
          isSyncing={isSyncing}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenApiSettings={() => setApiModalOpen(true)}
          onRefreshData={() => {
            syncFromApi(apiUrl).catch(() => {});
          }}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto space-y-5">
          {apiError && (
            <div className="no-print rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-3">
              <span>{apiError}</span>
              <button
                type="button"
                onClick={() => setApiError('')}
                className="text-rose-300 hover:text-white underline shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {activeTab === 'workspace' && (
            <WorkspaceView
              dataset={dataset}
              isSaving={isSaving}
              onSavePrediction={(payload) =>
                dispatchAction({ action: 'add_prediction', ...payload })
              }
            />
          )}

          {activeTab === 'experiments' && (
            <ExperimentsView
              evaluasi={evaluasi}
              histori={histori}
              isSaving={isSaving}
              onSaveEvaluation={(payload) =>
                dispatchAction({ action: 'save_evaluation', ...payload })
              }
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              histori={histori}
              dataset={dataset}
              evaluasi={evaluasi}
              isSaving={isSaving}
              onVerifyPrediction={(kode_uji, label_aktual) =>
                dispatchAction({ action: 'verify_prediction', kode_uji, label_aktual })
              }
              onDeletePrediction={(kode_uji) =>
                dispatchAction({ action: 'delete_prediction', kode_uji })
              }
            />
          )}

          {activeTab === 'dataset' && (
            <DatasetView
              dataset={dataset}
              isSaving={isSaving}
              onAddClass={(payload) =>
                dispatchAction({ action: 'add_class', ...payload })
              }
            />
          )}
        </main>
      </div>

      <ApiSettingsModal
        isOpen={apiModalOpen}
        currentUrl={apiUrl}
        onClose={() => setApiModalOpen(false)}
        onSaveUrl={handleSaveApiUrl}
        onResetLocalData={handleResetLocalData}
      />
    </div>
  );
}
