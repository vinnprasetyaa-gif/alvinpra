import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Printer,
  Search,
  Trash2,
  X,
  XCircle,
  Clock,
} from 'lucide-react';
import { GTSRB_CLASS_SPECS } from '../data/seedData';
import {
  DatasetRambu,
  EvaluasiModel,
  HistoriPengujian,
  SvmKernel,
  ValidationStatus,
} from '../types/signvision';
import { parseConfusionMatrix } from '../utils/metricsMath';

interface HistoryViewProps {
  histori: HistoriPengujian[];
  dataset: DatasetRambu[];
  evaluasi: EvaluasiModel[];
  isSaving: boolean;
  onVerifyPrediction: (kode_uji: string, label_aktual: string) => Promise<void>;
  onDeletePrediction: (kode_uji: string) => Promise<void>;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  histori,
  dataset,
  evaluasi,
  isSaving,
  onVerifyPrediction,
  onDeletePrediction,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | ValidationStatus>('Semua');
  const [kernelFilter, setKernelFilter] = useState<'Semua' | SvmKernel>('Semua');

  // Modals state
  const [verifyTarget, setVerifyTarget] = useState<HistoriPengujian | null>(null);
  const [selectedGroundTruth, setSelectedGroundTruth] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<HistoriPengujian | null>(null);
  const [reportTarget, setReportTarget] = useState<HistoriPengujian | 'ALL' | null>(null);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return histori.filter((row) => {
      if (statusFilter !== 'Semua' && row.status_validasi !== statusFilter) return false;
      if (kernelFilter !== 'Semua' && row.kernel_svm !== kernelFilter) return false;
      if (!q) return true;
      return (
        row.kode_uji.toLowerCase().includes(q) ||
        row.nama_file_citra.toLowerCase().includes(q) ||
        row.kelas_prediksi.toLowerCase().includes(q) ||
        row.kode_rambu.toLowerCase().includes(q)
      );
    });
  }, [histori, kernelFilter, search, statusFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Kode Uji',
      'Tanggal',
      'Nama File Citra',
      'Resolusi Awal',
      'Dimensi HOG',
      'Kernel SVM',
      'Kelas Prediksi',
      'Kode Rambu',
      'Confidence (%)',
      'Label Aktual',
      'Status Validasi',
      'Waktu Inferensi (ms)',
      'Catatan',
    ];
    const escapeCsv = (val: string | number) => {
      const str = String(val ?? '');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const lines = [
      headers.map(escapeCsv).join(','),
      ...filteredRows.map((r) =>
        [
          r.kode_uji,
          r.tanggal,
          r.nama_file_citra,
          r.resolusi_awal,
          r.dimensi_hog,
          r.kernel_svm,
          r.kelas_prediksi,
          r.kode_rambu,
          r.confidence_persen,
          r.label_aktual || '-',
          r.status_validasi,
          r.waktu_inferensi_ms,
          r.catatan,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signvision-ev-histori-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const latestEval = evaluasi[0] ?? null;
  const latestMatrix = latestEval
    ? parseConfusionMatrix(latestEval.confusion_matrix_json, 8)
    : [];

  return (
    <div className="space-y-6">
      {/* Filter & Export Bar */}
      <section className="no-print hud-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Log Pengujian Citra & Verifikasi Ground Truth
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Verifikasi label aktual untuk menghitung TP/FP, cetak laporan formal, atau ekspor riwayat ke CSV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setReportTarget('ALL')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#00F5FF]/50 bg-[#00F5FF]/12 text-xs font-semibold text-[#00F5FF] hover:bg-[#00F5FF]/20 transition-colors whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak Laporan Lengkap</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#00FF9D]/50 bg-[#00FF9D]/12 text-xs font-semibold text-[#00FF9D] hover:bg-[#00FF9D]/20 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ekspor CSV ({filteredRows.length})</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode uji, nama file citra, atau kelas rambu..."
              aria-label="Cari histori pengujian"
              className="w-full rounded-lg border border-slate-700 bg-[#060913] pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#00F5FF] focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'Semua' | ValidationStatus)}
              aria-label="Filter status validasi"
              className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-[#00F5FF] focus:outline-none"
            >
              <option value="Semua">Status: Semua Validasi</option>
              <option value="Benar (TP)">Benar (TP)</option>
              <option value="Salah (FP/FN)">Salah (FP/FN)</option>
              <option value="Belum Diverifikasi">Belum Diverifikasi</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={kernelFilter}
              onChange={(e) => setKernelFilter(e.target.value as 'Semua' | SvmKernel)}
              aria-label="Filter kernel SVM"
              className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-[#00F5FF] focus:outline-none"
            >
              <option value="Semua">Kernel: Semua</option>
              <option value="RBF">RBF</option>
              <option value="Linear">Linear</option>
              <option value="Polynomial">Polynomial</option>
            </select>
          </div>
        </div>
      </section>

      {/* History Table */}
      <section className="no-print hud-panel rounded-xl overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="text-sm font-semibold text-slate-200">
              Tidak ada data pengujian yang cocok dengan filter saat ini.
            </div>
            <p className="text-xs text-slate-400">
              Ubah kata kunci pencarian atau setel ulang filter untuk melihat seluruh riwayat.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('Semua');
                setKernelFilter('Semua');
              }}
              className="px-4 py-2 rounded-lg border border-[#00F5FF]/50 bg-[#00F5FF]/10 text-xs font-semibold text-[#00F5FF] hover:bg-[#00F5FF]/20"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#060913]/90 text-slate-400">
                  <th className="py-3 px-4 font-semibold">Kode Uji & Waktu</th>
                  <th className="py-3 px-4 font-semibold">Citra & Fitur HOG</th>
                  <th className="py-3 px-4 font-semibold">Kernel</th>
                  <th className="py-3 px-4 font-semibold">Prediksi & Confidence</th>
                  <th className="py-3 px-4 font-semibold">Label Aktual</th>
                  <th className="py-3 px-4 font-semibold">Status Validasi</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredRows.map((row) => (
                  <tr
                    key={row.kode_uji}
                    className="hover:bg-[#00F5FF]/5 transition-colors"
                  >
                    <td className="py-3 px-4 align-top">
                      <div className="font-mono font-semibold text-[#00F5FF] tabular-nums">
                        {row.kode_uji}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        {row.tanggal}
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top">
                      <div className="font-medium text-slate-100 max-w-[190px] truncate">
                        {row.nama_file_citra}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        {row.resolusi_awal} px · {row.dimensi_hog}-D · {row.waktu_inferensi_ms} ms
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top font-mono text-slate-200">
                      {row.kernel_svm}
                    </td>

                    <td className="py-3 px-4 align-top">
                      <div className="font-semibold text-white">{row.kelas_prediksi}</div>
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums mt-0.5">
                        {row.kode_rambu} ·{' '}
                        <span className="text-[#00FF9D] font-semibold">
                          {Number(row.confidence_persen).toFixed(1)}%
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top text-slate-300">
                      {row.label_aktual || <span className="text-slate-500">Belum diisi</span>}
                    </td>

                    <td className="py-3 px-4 align-top">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
                          row.status_validasi === 'Benar (TP)'
                            ? 'text-[#00FF9D]'
                            : row.status_validasi === 'Salah (FP/FN)'
                              ? 'text-[#FF00AA]'
                              : 'text-[#FFB800]'
                        }`}
                      >
                        {row.status_validasi === 'Benar (TP)' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        ) : row.status_validasi === 'Salah (FP/FN)' ? (
                          <XCircle className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{row.status_validasi}</span>
                      </span>
                    </td>

                    <td className="py-3 px-4 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyTarget(row);
                            setSelectedGroundTruth(row.label_aktual || row.kelas_prediksi);
                          }}
                          aria-label={`Verifikasi ${row.kode_uji}`}
                          className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-[#060913] text-[11px] font-medium text-slate-200 hover:border-[#00FF9D]/60 hover:text-[#00FF9D] transition-colors whitespace-nowrap"
                        >
                          Verifikasi
                        </button>

                        <button
                          type="button"
                          onClick={() => setReportTarget(row)}
                          aria-label={`Detail dan cetak laporan ${row.kode_uji}`}
                          className="p-1.5 rounded-md border border-slate-700 bg-[#060913] text-slate-300 hover:border-[#00F5FF]/60 hover:text-[#00F5FF] transition-colors"
                        >
                          <FileText className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          aria-label={`Hapus ${row.kode_uji}`}
                          className="p-1.5 rounded-md border border-slate-700 bg-[#060913] text-slate-300 hover:border-rose-500/60 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal 1: Verify Ground Truth */}
      {verifyTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0B1121] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 id="verify-modal-title" className="font-display text-base font-semibold text-white">
                Verifikasi Label Aktual ({verifyTarget.kode_uji})
              </h3>
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                aria-label="Tutup modal verifikasi"
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="text-xs text-slate-300 space-y-1">
              <div>
                Citra: <span className="font-mono text-white">{verifyTarget.nama_file_citra}</span>
              </div>
              <div>
                Prediksi Model:{' '}
                <strong className="text-[#00F5FF]">{verifyTarget.kelas_prediksi}</strong>
              </div>
            </div>

            <div>
              <label
                htmlFor="verify-ground-truth-select"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Pilih Label Aktual (Ground Truth)
              </label>
              <select
                id="verify-ground-truth-select"
                value={selectedGroundTruth}
                onChange={(e) => setSelectedGroundTruth(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-[#00F5FF] focus:outline-none"
              >
                {dataset.map((d) => (
                  <option key={d.kode_rambu} value={d.nama_rambu}>
                    {d.nama_rambu} ({d.kode_rambu})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSaving || !selectedGroundTruth}
                onClick={async () => {
                  await onVerifyPrediction(verifyTarget.kode_uji, selectedGroundTruth);
                  setVerifyTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-[#00FF9D] text-xs font-bold text-[#060913] hover:bg-[#33FFB0] disabled:opacity-50"
              >
                {isSaving ? 'Menyimpan...' : 'Simpan Verifikasi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Delete Confirmation */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="w-full max-w-md rounded-xl border border-rose-500/40 bg-[#0B1121] p-6 space-y-4">
            <h3 id="delete-modal-title" className="font-display text-base font-semibold text-white">
              Hapus Histori Pengujian?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Anda yakin ingin menghapus catatan{' '}
              <span className="font-mono text-[#00F5FF]">{deleteTarget.kode_uji}</span> (
              {deleteTarget.nama_file_citra})? Tindakan ini akan memperbarui daftar histori.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  await onDeletePrediction(deleteTarget.kode_uji);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {isSaving ? 'Menghapus...' : 'Ya, Hapus Data'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Printable Formal Report (Switches to crisp white paper on window.print()) */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
        >
          <div className="print-only-sheet w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-700 bg-[#0B1121] p-6 sm:p-8 space-y-6 my-auto">
            <div className="no-print flex items-center justify-between border-b border-slate-800 pb-4">
              <span className="text-xs font-mono text-[#00F5FF]">
                Pratinjau Laporan Pengujian (Otomatis Kertas Putih saat Dicetak)
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00F5FF] text-xs font-bold text-[#060913] hover:bg-[#33F7FF]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  aria-label="Tutup laporan cetak"
                  className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Report Body */}
            <div className="space-y-6">
              <div className="border-b border-slate-700 pb-4">
                <div className="text-xs font-mono uppercase tracking-wider text-[#00F5FF]">
                  Laporan Evaluasi Sistem Elektronika Kendaraan
                </div>
                <h2 id="report-modal-title" className="font-display text-xl font-bold text-white mt-1">
                  SignVision EV — Pengenalan Rambu Lalu Lintas (HOG + SVM + Confusion Matrix)
                </h2>
                <div className="text-xs text-slate-400 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  <span>Proyek Matematika 3 · D4 Teknik Elektronika</span>
                  <span>NRP 57 · Soal 15</span>
                  <span>Tanggal Cetak: {new Date().toLocaleDateString('id-ID')}</span>
                </div>
              </div>

              {/* Method Summary & Latest Model Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="print-surface rounded-lg border border-slate-800 bg-[#060913] p-4 space-y-2 text-xs">
                  <div className="font-semibold text-white">Ringkasan Metode Pengolahan Citra</div>
                  <p className="text-slate-300 leading-relaxed">
                    Citra rambu dinormalisasi ke grayscale, dihaluskan dengan filter Gaussian 3×3, diekstrak tepinya melalui operator Sobel (G = √(Gx² + Gy²), θ = arctan(Gy/Gx)), disusun menjadi histogram orientasi 9 bin (0°–160°) terblok L2-Hys, dan diklasifikasikan dengan Support Vector Machine (SVM).
                  </p>
                </div>

                {latestEval && (
                  <div className="print-surface rounded-lg border border-slate-800 bg-[#060913] p-4 space-y-2 text-xs">
                    <div className="font-semibold text-white">
                      Metrik Evaluasi Model Acuan ({latestEval.id_eksperimen})
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono tabular-nums pt-1">
                      <div>Akurasi: <strong>{latestEval.akurasi_persen.toFixed(2)}%</strong></div>
                      <div>Macro Precision: <strong>{latestEval.precision_macro.toFixed(2)}%</strong></div>
                      <div>Macro Recall: <strong>{latestEval.recall_macro.toFixed(2)}%</strong></div>
                      <div>Macro F1-Score: <strong>{latestEval.f1_score_macro.toFixed(2)}%</strong></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Compact Confusion Matrix in Report */}
              {latestMatrix.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-white">
                    Ringkasan Confusion Matrix ({latestEval?.nama_model})
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[11px] font-mono">
                      <thead>
                        <tr>
                          <th className="border border-slate-800 p-1.5 text-left">Aktual \ Pred</th>
                          {GTSRB_CLASS_SPECS.slice(0, latestMatrix.length).map((c) => (
                            <th key={c.kode_rambu} className="border border-slate-800 p-1.5 text-center">
                              {c.shortLabel}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {latestMatrix.map((row, rIdx) => (
                          <tr key={`rep-r-${rIdx}`}>
                            <th className="border border-slate-800 p-1.5 text-left">
                              {GTSRB_CLASS_SPECS[rIdx]?.shortLabel ?? `K-${rIdx + 1}`}
                            </th>
                            {row.map((val, cIdx) => (
                              <td
                                key={`rep-c-${rIdx}-${cIdx}`}
                                className={`border border-slate-800 p-1.5 text-center tabular-nums ${
                                  rIdx === cIdx ? 'font-bold text-[#00FF9D]' : 'text-slate-400'
                                }`}
                              >
                                {val}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Selected or All History Rows */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-white">
                  {reportTarget === 'ALL'
                    ? `Daftar Histori Pengujian (${filteredRows.length} rekaman)`
                    : `Detail Pengujian ${reportTarget.kode_uji}`}
                </div>
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#060913]">
                      <th className="border border-slate-800 p-2 text-left">Kode Uji</th>
                      <th className="border border-slate-800 p-2 text-left">Citra</th>
                      <th className="border border-slate-800 p-2 text-left">Kernel</th>
                      <th className="border border-slate-800 p-2 text-left">Prediksi</th>
                      <th className="border border-slate-800 p-2 text-left">Aktual</th>
                      <th className="border border-slate-800 p-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(reportTarget === 'ALL' ? filteredRows : [reportTarget]).map((r) => (
                      <tr key={`rep-row-${r.kode_uji}`}>
                        <td className="border border-slate-800 p-2 font-mono">{r.kode_uji}</td>
                        <td className="border border-slate-800 p-2">{r.nama_file_citra}</td>
                        <td className="border border-slate-800 p-2 font-mono">{r.kernel_svm}</td>
                        <td className="border border-slate-800 p-2">
                          {r.kelas_prediksi} ({r.confidence_persen}%)
                        </td>
                        <td className="border border-slate-800 p-2">{r.label_aktual || '-'}</td>
                        <td className="border border-slate-800 p-2">{r.status_validasi}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="print-surface rounded-lg border border-slate-800 bg-[#060913] p-3 text-[11px] text-slate-400">
                Catatan Validitas: Hasil berupa prototipe indikatif untuk sistem elektronika kendaraan, bukan sertifikasi alat keselamatan jalan.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
