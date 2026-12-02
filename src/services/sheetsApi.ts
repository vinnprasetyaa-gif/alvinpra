import { SEED_DATASET, SEED_EVALUASI, SEED_HISTORI } from '../data/seedData';
import {
  DashboardApiResponse,
  DatasetRambu,
  EvaluasiModel,
  HistoriPengujian,
  SvmKernel,
} from '../types/signvision';
import { computeValidationStatus } from '../utils/metricsMath';

export const DEFAULT_API_URL = 'PASTE_URL_APPS_SCRIPT_KAMU_DISINI';

const STORAGE_API_KEY = 'signvision_ev_api_url';
const STORAGE_LOCAL_DATA_KEY = 'signvision_ev_local_db_v1';

export interface LocalDbState {
  histori: HistoriPengujian[];
  dataset: DatasetRambu[];
  evaluasi: EvaluasiModel[];
}

export function getStoredApiUrl(): string {
  try {
    const saved = localStorage.getItem(STORAGE_API_KEY);
    if (saved && saved.trim().length > 0) {
      return saved.trim();
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_API_URL;
}

export function saveStoredApiUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed || trimmed === DEFAULT_API_URL) {
      localStorage.removeItem(STORAGE_API_KEY);
    } else {
      localStorage.setItem(STORAGE_API_KEY, trimmed);
    }
  } catch {
    // ignore
  }
}

export function isApiUrlValid(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed || trimmed === DEFAULT_API_URL) return false;
  return trimmed.startsWith('https://script.google.com/') || trimmed.startsWith('http://') || trimmed.startsWith('https://');
}

export function loadLocalSimulationDb(): LocalDbState {
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDbState;
      if (
        Array.isArray(parsed.histori) &&
        Array.isArray(parsed.dataset) &&
        Array.isArray(parsed.evaluasi)
      ) {
        return parsed;
      }
    }
  } catch {
    // fallback to seed
  }
  return {
    histori: [...SEED_HISTORI],
    dataset: [...SEED_DATASET],
    evaluasi: [...SEED_EVALUASI],
  };
}

export function saveLocalSimulationDb(db: LocalDbState): void {
  try {
    localStorage.setItem(STORAGE_LOCAL_DATA_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

export function resetLocalSimulationDb(): LocalDbState {
  const fresh: LocalDbState = {
    histori: [...SEED_HISTORI],
    dataset: [...SEED_DATASET],
    evaluasi: [...SEED_EVALUASI],
  };
  saveLocalSimulationDb(fresh);
  return fresh;
}

function formatNowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export type PostActionPayload =
  | {
      action: 'add_prediction';
      nama_file_citra: string;
      resolusi_awal: string;
      dimensi_hog: number;
      kernel_svm: SvmKernel;
      kelas_prediksi: string;
      kode_rambu: string;
      confidence_persen: number;
      label_aktual: string;
      waktu_inferensi_ms: number;
      catatan: string;
    }
  | {
      action: 'verify_prediction';
      kode_uji: string;
      label_aktual: string;
    }
  | {
      action: 'save_evaluation';
      nama_model: string;
      param_hog: string;
      kernel_svm: SvmKernel;
      akurasi_persen: number;
      precision_macro: number;
      recall_macro: number;
      f1_score_macro: number;
      confusion_matrix_json: string;
    }
  | {
      action: 'add_class';
      kode_rambu: string;
      nama_rambu: string;
      kategori: string;
      jumlah_train: number;
      jumlah_test: number;
      sumber_data: string;
    }
  | {
      action: 'delete_prediction';
      kode_uji: string;
    };

/**
 * GET Dashboard data from Google Apps Script Web App API.
 */
export async function fetchGoogleSheetsData(apiUrl: string): Promise<DashboardApiResponse> {
  const res = await fetch(apiUrl, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Gagal mengambil data dari Google Sheets.`);
  }
  const data = (await res.json()) as DashboardApiResponse;
  if (data.status !== 'success') {
    throw new Error(data.message || 'Respons API Google Apps Script tidak valid.');
  }
  return {
    status: 'success',
    proyek: data.proyek,
    metode: data.metode,
    histori: Array.isArray(data.histori) ? data.histori : [],
    dataset: Array.isArray(data.dataset) ? data.dataset : [],
    evaluasi: Array.isArray(data.evaluasi) ? data.evaluasi : [],
  };
}

/**
 * POST Action to Google Apps Script Web App API.
 * Strictly uses Content-Type: text/plain;charset=utf-8 to prevent CORS preflight.
 */
export async function postGoogleSheetsAction(
  apiUrl: string,
  payload: PostActionPayload
): Promise<DashboardApiResponse> {
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Gagal mengirim data ke Google Sheets.`);
  }
  const data = (await res.json()) as DashboardApiResponse;
  if (data.status !== 'success') {
    throw new Error(data.message || 'Gagal memproses aksi pada Google Apps Script.');
  }
  return data;
}

/**
 * Applies any PostActionPayload deterministically against local simulation storage.
 */
export function applyLocalAction(
  current: LocalDbState,
  payload: PostActionPayload
): { db: LocalDbState; message: string } {
  const next: LocalDbState = {
    histori: [...current.histori],
    dataset: [...current.dataset],
    evaluasi: [...current.evaluasi],
  };

  let message = 'Berhasil diperbarui pada penyimpanan simulasi lokal.';

  switch (payload.action) {
    case 'add_prediction': {
      const nextNum = current.histori.length + 1;
      const kodeUji = `UJI-2026-${String(nextNum).padStart(3, '0')}-${Math.floor(10 + Math.random() * 89)}`;
      const item: HistoriPengujian = {
        kode_uji: kodeUji,
        tanggal: formatNowTimestamp(),
        nama_file_citra: payload.nama_file_citra,
        resolusi_awal: payload.resolusi_awal,
        dimensi_hog: payload.dimensi_hog,
        kernel_svm: payload.kernel_svm,
        kelas_prediksi: payload.kelas_prediksi,
        kode_rambu: payload.kode_rambu,
        confidence_persen: payload.confidence_persen,
        label_aktual: payload.label_aktual,
        status_validasi: computeValidationStatus(payload.kelas_prediksi, payload.label_aktual),
        waktu_inferensi_ms: payload.waktu_inferensi_ms,
        catatan: payload.catatan,
      };
      next.histori = [item, ...next.histori];
      message = `Pengujian ${kodeUji} tersimpan ke mode simulasi lokal.`;
      break;
    }

    case 'verify_prediction': {
      next.histori = next.histori.map((row) =>
        row.kode_uji === payload.kode_uji
          ? {
              ...row,
              label_aktual: payload.label_aktual,
              status_validasi: computeValidationStatus(row.kelas_prediksi, payload.label_aktual),
            }
          : row
      );
      message = `Label aktual untuk ${payload.kode_uji} berhasil diverifikasi.`;
      break;
    }

    case 'save_evaluation': {
      const idExp = `EXP-${Date.now().toString().slice(-5)}`;
      const evalRow: EvaluasiModel = {
        id_eksperimen: idExp,
        tanggal: formatNowTimestamp(),
        nama_model: payload.nama_model,
        param_hog: payload.param_hog,
        kernel_svm: payload.kernel_svm,
        akurasi_persen: payload.akurasi_persen,
        precision_macro: payload.precision_macro,
        recall_macro: payload.recall_macro,
        f1_score_macro: payload.f1_score_macro,
        confusion_matrix_json: payload.confusion_matrix_json,
      };
      next.evaluasi = [evalRow, ...next.evaluasi];
      message = `Log eksperimen ${idExp} berhasil disimpan.`;
      break;
    }

    case 'add_class': {
      const exists = next.dataset.some(
        (d) => d.kode_rambu.toLowerCase() === payload.kode_rambu.toLowerCase()
      );
      if (exists) {
        next.dataset = next.dataset.map((d) =>
          d.kode_rambu.toLowerCase() === payload.kode_rambu.toLowerCase()
            ? { ...payload }
            : d
        );
      } else {
        next.dataset = [...next.dataset, { ...payload }];
      }
      message = `Kelas rambu ${payload.nama_rambu} (${payload.kode_rambu}) ditambahkan ke dataset.`;
      break;
    }

    case 'delete_prediction': {
      next.histori = next.histori.filter((row) => row.kode_uji !== payload.kode_uji);
      message = `Riwayat ${payload.kode_uji} berhasil dihapus.`;
      break;
    }
  }

  saveLocalSimulationDb(next);
  return { db: next, message };
}
