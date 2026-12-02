import React, { useEffect, useState } from 'react';
import { CheckCircle2, Link2, RotateCcw, X } from 'lucide-react';
import { DEFAULT_API_URL, isApiUrlValid } from '../services/sheetsApi';

interface ApiSettingsModalProps {
  isOpen: boolean;
  currentUrl: string;
  onClose: () => void;
  onSaveUrl: (newUrl: string) => Promise<void>;
  onResetLocalData: () => void;
}

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  isOpen,
  currentUrl,
  onClose,
  onSaveUrl,
  onResetLocalData,
}) => {
  const [inputUrl, setInputUrl] = useState(currentUrl);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setInputUrl(currentUrl === DEFAULT_API_URL ? '' : currentUrl);
      setErrorMsg('');
    }
  }, [isOpen, currentUrl]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputUrl.trim();
    if (trimmed && !isApiUrlValid(trimmed)) {
      setErrorMsg(
        'Masukkan URL Google Apps Script yang valid (dimulai dengan https://script.google.com/... atau kosongkan untuk Mode Simulasi Lokal).'
      );
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      await onSaveUrl(trimmed || DEFAULT_API_URL);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke URL Apps Script. Periksa izin akses Web App (Anyone).'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-settings-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-700 bg-[#0B1121] shadow-[0_0_40px_rgba(0,245,255,0.12)] overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Link2 className="h-5 w-5 text-[#00F5FF]" />
            <h2 id="api-settings-title" className="font-display text-lg font-semibold text-white">
              Pengaturan API Google Sheets
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pengaturan API"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label
              htmlFor="apps-script-url-input"
              className="block text-sm font-medium text-slate-200 mb-2"
            >
              URL Web App Google Apps Script
            </label>
            <input
              id="apps-script-url-input"
              type="url"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:border-[#00F5FF] focus:outline-none"
            />
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              Kosongkan input ini jika ingin kembali ke{' '}
              <span className="text-[#FFB800] font-medium">Mode Simulasi Lokal (Subset GTSRB)</span>.
              URL disimpan di <code className="text-[#00F5FF]">localStorage</code> browser tanpa perlu mengedit kode sumber.
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#060913] p-4 space-y-2 text-xs text-slate-300">
            <div className="font-semibold text-[#00F5FF]">
              Spesifikasi Komunikasi Bebas CORS:
            </div>
            <ul className="space-y-1 text-slate-400 list-disc list-inside">
              <li>
                <span className="font-mono text-slate-200">GET</span> mengambil JSON{' '}
                <code className="text-slate-300">{'{ status, histori, dataset, evaluasi }'}</code>
              </li>
              <li>
                <span className="font-mono text-slate-200">POST</span> menggunakan header{' '}
                <code className="text-[#00FF9D]">Content-Type: text/plain;charset=utf-8</code> agar tidak memicu CORS preflight.
              </li>
              <li>
                Mendukung action: <code className="text-slate-300">add_prediction</code>,{' '}
                <code className="text-slate-300">verify_prediction</code>,{' '}
                <code className="text-slate-300">save_evaluation</code>,{' '}
                <code className="text-slate-300">add_class</code>, dan{' '}
                <code className="text-slate-300">delete_prediction</code>.
              </li>
            </ul>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() => {
                onResetLocalData();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Data Simulasi</span>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00F5FF] text-xs font-bold text-[#060913] hover:bg-[#33F7FF] disabled:opacity-60 transition-colors"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{saving ? 'Menyambungkan...' : 'Simpan & Sinkronkan'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
