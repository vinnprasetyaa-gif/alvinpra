import React, { useMemo, useState } from 'react';
import {
  Database,
  ExternalLink,
  Plus,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DatasetRambu } from '../types/signvision';

interface DatasetViewProps {
  dataset: DatasetRambu[];
  isSaving: boolean;
  onAddClass: (payload: DatasetRambu) => Promise<void>;
}

export const DatasetView: React.FC<DatasetViewProps> = ({
  dataset,
  isSaving,
  onAddClass,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [kodeRambu, setKodeRambu] = useState('');
  const [namaRambu, setNamaRambu] = useState('');
  const [kategori, setKategori] = useState('Larangan');
  const [jumlahTrain, setJumlahTrain] = useState('450');
  const [jumlahTest, setJumlahTest] = useState('150');
  const [sumberData, setSumberData] = useState('Rekaman Kamera EV Mandiri');
  const [formError, setFormError] = useState('');

  const totals = useMemo(() => {
    const train = dataset.reduce((acc, d) => acc + (Number(d.jumlah_train) || 0), 0);
    const test = dataset.reduce((acc, d) => acc + (Number(d.jumlah_test) || 0), 0);
    return {
      classes: dataset.length,
      train,
      test,
      all: train + test,
    };
  }, [dataset]);

  const chartData = useMemo(
    () =>
      dataset.map((d) => ({
        kode: d.kode_rambu,
        nama: d.nama_rambu,
        Train: Number(d.jumlah_train) || 0,
        Test: Number(d.jumlah_test) || 0,
      })),
    [dataset]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = kodeRambu.trim();
    const cleanName = namaRambu.trim();
    const trainNum = Number(jumlahTrain);
    const testNum = Number(jumlahTest);

    if (!cleanCode || !cleanName) {
      setFormError('Kode rambu dan nama rambu wajib diisi.');
      return;
    }
    if (!Number.isFinite(trainNum) || trainNum < 0 || !Number.isFinite(testNum) || testNum < 0) {
      setFormError('Jumlah sampel Train dan Test harus berupa angka valid >= 0.');
      return;
    }

    setFormError('');
    await onAddClass({
      kode_rambu: cleanCode,
      nama_rambu: cleanName,
      kategori,
      jumlah_train: trainNum,
      jumlah_test: testNum,
      sumber_data: sumberData.trim() || 'Rekaman Kamera EV Mandiri',
    });

    setKodeRambu('');
    setNamaRambu('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Overview Header + Official GTSRB Link */}
      <section className="hud-panel rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-[#00F5FF]" />
              <h2 className="font-display text-base font-semibold text-white">
                Subset Dataset GTSRB & Rekaman Rambu Mandiri
              </h2>
            </div>
            <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">
              Menggunakan subset standar{' '}
              <strong className="text-slate-200">
                German Traffic Sign Recognition Benchmark (GTSRB)
              </strong>{' '}
              serta mendukung penambahan kelas rambu lalu lintas lokal Indonesia hasil akuisisi kamera kendaraan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="https://benchmark.ini.rub.de/gtsrb_news.html"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-[#060913] text-xs font-medium text-slate-200 hover:border-[#00F5FF]/60 hover:text-[#00F5FF] transition-colors whitespace-nowrap"
            >
              <span>Sumber Resmi GTSRB</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00F5FF] text-xs font-bold text-[#060913] hover:bg-[#33F7FF] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Kelas / Rekaman Mandiri</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-800 bg-[#060913] p-4">
            <div className="text-xs text-slate-400">Total Kelas Aktif</div>
            <div className="font-mono text-2xl font-bold text-[#00F5FF] tabular-nums mt-1">
              {totals.classes}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#060913] p-4">
            <div className="text-xs text-slate-400">Total Sampel Train</div>
            <div className="font-mono text-2xl font-bold text-[#00FF9D] tabular-nums mt-1">
              {totals.train.toLocaleString('id-ID')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#060913] p-4">
            <div className="text-xs text-slate-400">Total Sampel Test</div>
            <div className="font-mono text-2xl font-bold text-[#FF00AA] tabular-nums mt-1">
              {totals.test.toLocaleString('id-ID')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#060913] p-4">
            <div className="text-xs text-slate-400">Rasio Split Train / Test</div>
            <div className="font-mono text-2xl font-bold text-[#FFB800] tabular-nums mt-1">
              {totals.all > 0 ? `${Math.round((totals.train / totals.all) * 100)}%` : '0%'}
            </div>
          </div>
        </div>
      </section>

      {/* Recharts BarChart: Train vs Test per Class */}
      <section className="hud-panel rounded-xl p-5 space-y-3">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Distribusi Sampel Train vs Test per Kelas Rambu
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Perbandingan jumlah citra latih dan citra uji pada masing-masing kelas rambu.
          </p>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
              <XAxis
                dataKey="kode"
                stroke="#94a3b8"
                tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              />
              <YAxis
                stroke="#94a3b8"
                tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B1121',
                  borderColor: '#00F5FF',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#f8fafc',
                }}
                labelFormatter={(label, payload) => {
                  const nama = payload?.[0]?.payload?.nama;
                  return nama ? `${label} — ${nama}` : String(label);
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Train" name="Jumlah Train" fill="#00F5FF" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Test" name="Jumlah Test" fill="#FF00AA" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Active Classes Table */}
      <section className="hud-panel rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#060913]/90 text-slate-400">
                <th className="py-3 px-4 font-semibold">Kode Rambu</th>
                <th className="py-3 px-4 font-semibold">Nama Kelas Rambu</th>
                <th className="py-3 px-4 font-semibold">Kategori</th>
                <th className="py-3 px-4 font-semibold text-right">Train</th>
                <th className="py-3 px-4 font-semibold text-right">Test</th>
                <th className="py-3 px-4 font-semibold">Sumber Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {dataset.map((row) => (
                <tr key={row.kode_rambu} className="hover:bg-[#00F5FF]/5 transition-colors">
                  <td className="py-3 px-4 font-mono font-semibold text-[#00F5FF]">
                    {row.kode_rambu}
                  </td>
                  <td className="py-3 px-4 font-semibold text-white">{row.nama_rambu}</td>
                  <td className="py-3 px-4 text-slate-300">{row.kategori}</td>
                  <td className="py-3 px-4 text-right font-mono text-[#00FF9D] tabular-nums">
                    {Number(row.jumlah_train).toLocaleString('id-ID')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[#FF00AA] tabular-nums">
                    {Number(row.jumlah_test).toLocaleString('id-ID')}
                  </td>
                  <td className="py-3 px-4 text-slate-400">{row.sumber_data}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Add Class */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-class-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0B1121] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h3 id="add-class-title" className="font-display text-base font-semibold text-white">
                Tambah Kelas Rambu / Rekaman Mandiri
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal tambah kelas"
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="input-kode-rambu"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Kode Rambu
                  </label>
                  <input
                    id="input-kode-rambu"
                    type="text"
                    value={kodeRambu}
                    onChange={(e) => setKodeRambu(e.target.value)}
                    placeholder="Misal: IDN-01"
                    className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs font-mono text-slate-100 focus:border-[#00F5FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="input-kategori-rambu"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Kategori
                  </label>
                  <select
                    id="input-kategori-rambu"
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-[#00F5FF] focus:outline-none"
                  >
                    <option value="Larangan">Larangan</option>
                    <option value="Peringatan">Peringatan</option>
                    <option value="Perintah">Perintah</option>
                    <option value="Prioritas">Prioritas</option>
                    <option value="Batas Kecepatan">Batas Kecepatan</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="input-nama-rambu"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Nama Kelas Rambu
                </label>
                <input
                  id="input-nama-rambu"
                  type="text"
                  value={namaRambu}
                  onChange={(e) => setNamaRambu(e.target.value)}
                  placeholder="Misal: Dilarang Parkir (Lokal)"
                  className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-[#00F5FF] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="input-jumlah-train"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Jumlah Sampel Train
                  </label>
                  <input
                    id="input-jumlah-train"
                    type="number"
                    min={0}
                    value={jumlahTrain}
                    onChange={(e) => setJumlahTrain(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs font-mono text-slate-100 focus:border-[#00F5FF] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="input-jumlah-test"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Jumlah Sampel Test
                  </label>
                  <input
                    id="input-jumlah-test"
                    type="number"
                    min={0}
                    value={jumlahTest}
                    onChange={(e) => setJumlahTest(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs font-mono text-slate-100 focus:border-[#00F5FF] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="input-sumber-data"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Sumber Data
                </label>
                <input
                  id="input-sumber-data"
                  type="text"
                  value={sumberData}
                  onChange={(e) => setSumberData(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-[#00F5FF] focus:outline-none"
                />
              </div>

              {formError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-700 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-lg bg-[#00F5FF] text-xs font-bold text-[#060913] hover:bg-[#33F7FF] disabled:opacity-50"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Kelas Rambu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
