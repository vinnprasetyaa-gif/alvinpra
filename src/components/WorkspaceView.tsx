import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Image as ImageIcon,
  Save,
  ShieldAlert,
  Sliders,
  UploadCloud,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DatasetRambu,
  HogCellSize,
  ImagePipelineOutput,
  ResizeResolution,
  SvmKernel,
} from '../types/signvision';
import { runHogSvmPipelineFromPixels } from '../utils/hogSvmEngine';
import {
  BUILTIN_GTSRB_SAMPLES,
  BuiltinGtsrbSample,
  renderHudPanels,
} from '../utils/gtsrbSamples';

interface WorkspaceViewProps {
  dataset: DatasetRambu[];
  isSaving: boolean;
  onSavePrediction: (payload: {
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
  }) => Promise<void>;
}

const SampleThumbnail: React.FC<{ sample: BuiltinGtsrbSample }> = ({ sample }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) sample.render(ctx, 64);
  }, [sample]);

  return (
    <canvas
      ref={ref}
      className="h-10 w-10 rounded-md border border-slate-700/80 shrink-0"
      aria-hidden="true"
    />
  );
};

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  dataset,
  isSaving,
  onSavePrediction,
}) => {
  const [resizeSize, setResizeSize] = useState<ResizeResolution>(64);
  const [cellSize, setCellSize] = useState<HogCellSize>(8);
  const [kernel, setKernel] = useState<SvmKernel>('RBF');
  const [labelAktual, setLabelAktual] = useState<string>('');
  const [catatan, setCatatan] = useState<string>('');
  const [activeSampleId, setActiveSampleId] = useState<string>(BUILTIN_GTSRB_SAMPLES[0].id);
  const [imageName, setImageName] = useState<string>(BUILTIN_GTSRB_SAMPLES[0].filename);
  const [dragActive, setDragActive] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string>('');

  // Store the current full-res source canvas offscreen so parameter changes re-run instantly
  const sourceBufferRef = useRef<HTMLCanvasElement | null>(null);
  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const grayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sobelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hogCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pipelineResult, setPipelineResult] = useState<ImagePipelineOutput | null>(null);

  const executePipelineOnBuffer = useCallback(
    (
      srcCanvas: HTMLCanvasElement,
      targetSize: ResizeResolution,
      targetCell: HogCellSize,
      targetKernel: SvmKernel
    ) => {
      // Draw Panel 1 (Original)
      const origCanvas = origCanvasRef.current;
      if (origCanvas) {
        origCanvas.width = 256;
        origCanvas.height = 256;
        const octx = origCanvas.getContext('2d');
        if (octx) {
          octx.clearRect(0, 0, 256, 256);
          octx.drawImage(srcCanvas, 0, 0, 256, 256);
        }
      }

      // Downsample / Resize to targetSize x targetSize for real pixel extraction
      const workCanvas = document.createElement('canvas');
      workCanvas.width = targetSize;
      workCanvas.height = targetSize;
      const wctx = workCanvas.getContext('2d');
      if (!wctx) return;

      wctx.drawImage(srcCanvas, 0, 0, targetSize, targetSize);
      const imageData = wctx.getImageData(0, 0, targetSize, targetSize);

      const output = runHogSvmPipelineFromPixels(
        imageData.data,
        targetSize,
        targetSize,
        srcCanvas.width,
        srcCanvas.height,
        targetCell,
        targetKernel
      );

      setPipelineResult(output);
      renderHudPanels(
        output,
        grayCanvasRef.current,
        sobelCanvasRef.current,
        hogCanvasRef.current
      );
    },
    []
  );

  const loadBuiltinSample = useCallback(
    (sample: BuiltinGtsrbSample) => {
      const offscreen = document.createElement('canvas');
      offscreen.width = 128;
      offscreen.height = 128;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return;
      sample.render(ctx, 128);
      sourceBufferRef.current = offscreen;
      setActiveSampleId(sample.id);
      setImageName(sample.filename);
      setLabelAktual(sample.nama_rambu);
      setUploadError('');
      setSaveFeedback('');
      executePipelineOnBuffer(offscreen, resizeSize, cellSize, kernel);
    },
    [cellSize, executePipelineOnBuffer, kernel, resizeSize]
  );

  // Initialize with Stop sample on mount
  useEffect(() => {
    if (!sourceBufferRef.current) {
      loadBuiltinSample(BUILTIN_GTSRB_SAMPLES[0]);
    }
  }, [loadBuiltinSample]);

  // Re-run pipeline whenever parameters change
  useEffect(() => {
    if (sourceBufferRef.current) {
      executePipelineOnBuffer(sourceBufferRef.current, resizeSize, cellSize, kernel);
    }
  }, [resizeSize, cellSize, kernel, executePipelineOnBuffer]);

  // Re-render HUD canvases when pipelineResult updates
  useEffect(() => {
    if (pipelineResult) {
      renderHudPanels(
        pipelineResult,
        grayCanvasRef.current,
        sobelCanvasRef.current,
        hogCanvasRef.current
      );
    }
  }, [pipelineResult]);

  const handleImageFile = (file: File) => {
    if (!file.type.match(/^image\/(jpeg|jpg|png|webp)$/i) && !file.name.match(/\.(jpe?g|png)$/i)) {
      setUploadError('Format berkas tidak didukung. Unggah citra rambu berformat .JPG atau .PNG.');
      return;
    }
    setUploadError('');
    setSaveFeedback('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const offscreen = document.createElement('canvas');
        offscreen.width = img.naturalWidth || 128;
        offscreen.height = img.naturalHeight || 128;
        const ctx = offscreen.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        sourceBufferRef.current = offscreen;
        setActiveSampleId('');
        setImageName(file.name);
        setLabelAktual('');
        executePipelineOnBuffer(offscreen, resizeSize, cellSize, kernel);
      };
      img.onerror = () => {
        setUploadError('Citra gagal didekode oleh browser. Coba unggah file JPG/PNG lainnya.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveResult = async () => {
    if (!pipelineResult) return;
    setSaveFeedback('');
    await onSavePrediction({
      nama_file_citra: imageName,
      resolusi_awal: `${pipelineResult.originalWidth}x${pipelineResult.originalHeight}`,
      dimensi_hog: pipelineResult.dimensiHog,
      kernel_svm: kernel,
      kelas_prediksi: pipelineResult.bestPrediction.nama_rambu,
      kode_rambu: pipelineResult.bestPrediction.kode_rambu,
      confidence_persen: pipelineResult.bestPrediction.confidence,
      label_aktual: labelAktual,
      waktu_inferensi_ms: pipelineResult.inferenceTimeMs,
      catatan:
        catatan.trim() ||
        `Pengujian ${resizeSize}x${resizeSize} px, sel HOG ${cellSize}x${cellSize}, kernel ${kernel}`,
    });
    setSaveFeedback('Hasil pengujian berhasil disimpan dan disinkronkan.');
  };

  const best = pipelineResult?.bestPrediction;

  return (
    <div className="space-y-6">
      {/* Row 1: Upload / Sample Picker + Parameter Control */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: Dropzone + Sample Selector */}
        <section className="xl:col-span-7 hud-panel rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Input Citra Rambu Lalu Lintas
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Unggah foto rambu (.JPG / .PNG) atau klik salah satu sampel subset GTSRB di bawah.
              </p>
            </div>
            <span className="font-mono text-xs text-[#00F5FF]">
              File aktif: {imageName}
            </span>
          </div>

          {/* Cyber Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleImageFile(file);
            }}
            className={`rounded-xl border border-dashed p-5 transition-colors ${
              dragActive
                ? 'border-[#00F5FF] bg-[#00F5FF]/10'
                : 'border-slate-700 bg-[#060913]/80 hover:border-[#00F5FF]/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,.jpg,.jpeg,.png"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImageFile(file);
              }}
            />
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 text-center sm:text-left">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#00F5FF]/35 bg-[#00F5FF]/10 text-[#00F5FF]">
                  <UploadCloud className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-medium text-slate-200">
                    Seret & lepas citra rambu ke area ini
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Diproses langsung di browser via HTML5 Canvas (tanpa unggah ke server luar)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-lg border border-[#00F5FF]/60 bg-[#00F5FF]/15 text-xs font-semibold text-[#00F5FF] hover:bg-[#00F5FF]/25 transition-colors whitespace-nowrap shrink-0"
              >
                Pilih Berkas .JPG / .PNG
              </button>
            </div>
          </div>

          {uploadError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Builtin GTSRB Samples */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-300">
              Pilih Contoh Citra Rambu GTSRB Bawaan (Uji Instan):
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {BUILTIN_GTSRB_SAMPLES.map((sample) => {
                const active = activeSampleId === sample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => loadBuiltinSample(sample)}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border text-left transition-all ${
                      active
                        ? 'border-[#00F5FF] bg-[#00F5FF]/12 shadow-[0_0_16px_rgba(0,245,255,0.18)]'
                        : 'border-slate-800 bg-[#060913]/80 hover:border-slate-600'
                    }`}
                  >
                    <SampleThumbnail sample={sample} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-slate-100 leading-tight line-clamp-2">
                        {sample.nama_rambu}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate">
                        {sample.kode_rambu}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Pipeline Parameters & Ground Truth */}
        <section className="xl:col-span-5 hud-panel rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#00F5FF]" />
              <h2 className="font-display text-base font-semibold text-white">
                Parameter Pipeline HOG & SVM
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Resolusi Resize
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#060913] border border-slate-800">
                  {([32, 64] as ResizeResolution[]).map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => setResizeSize(res)}
                      className={`py-1.5 px-2 rounded-md text-xs font-mono font-semibold transition-colors ${
                        resizeSize === res
                          ? 'bg-[#00F5FF] text-[#060913]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {res}x{res} px
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Ukuran Sel HOG
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#060913] border border-slate-800">
                  {([8, 16] as HogCellSize[]).map((cell) => (
                    <button
                      key={cell}
                      type="button"
                      onClick={() => setCellSize(cell)}
                      className={`py-1.5 px-2 rounded-md text-xs font-mono font-semibold transition-colors ${
                        cellSize === cell
                          ? 'bg-[#00FF9D] text-[#060913]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cell}x{cell} px
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Kernel Klasifikasi SVM
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#060913] border border-slate-800">
                {(['Linear', 'RBF', 'Polynomial'] as SvmKernel[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKernel(k)}
                    className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors ${
                      kernel === k
                        ? 'bg-[#FF00AA] text-white shadow-[0_0_12px_rgba(255,0,170,0.35)]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="ground-truth-select"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Label Aktual (Opsional)
                </label>
                <select
                  id="ground-truth-select"
                  value={labelAktual}
                  onChange={(e) => setLabelAktual(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-[#00F5FF] focus:outline-none"
                >
                  <option value="">Belum Diverifikasi</option>
                  {dataset.map((d) => (
                    <option key={d.kode_rambu} value={d.nama_rambu}>
                      {d.nama_rambu} ({d.kode_rambu})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="test-notes-input"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Catatan Pengujian
                </label>
                <input
                  id="test-notes-input"
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Misal: Uji jarak 10m sore hari"
                  className="w-full rounded-lg border border-slate-700 bg-[#060913] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-[#00F5FF] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400">Dimensi Vektor Fitur HOG:</span>
            <span className="font-mono font-semibold text-[#00F5FF] tabular-nums">
              {pipelineResult ? `${pipelineResult.dimensiHog} fitur (9 bin · blok 2x2)` : '—'}
            </span>
          </div>
        </section>
      </div>

      {/* Row 2: 4-Panel Real Canvas Visualization Grid */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-white">
            Visualisasi Pipeline Pengolahan Citra (HTML5 Canvas)
          </h2>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {pipelineResult
              ? `Asli ${pipelineResult.originalWidth}x${pipelineResult.originalHeight} -> Normalisasi ${pipelineResult.width}x${pipelineResult.height} px · Waktu inferensi ${pipelineResult.inferenceTimeMs} ms`
              : 'Memproses citra...'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Panel 1: Original */}
          <div className="hud-panel-interactive rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                1. Citra Asli (Original)
              </span>
              <ImageIcon className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <div className="aspect-square w-full rounded-lg border border-slate-700 bg-[#04070F] overflow-hidden flex items-center justify-center">
              <canvas
                ref={origCanvasRef}
                data-testid="canvas-original"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              Resolusi awal: {pipelineResult ? `${pipelineResult.originalWidth}×${pipelineResult.originalHeight} px` : '—'}
            </div>
          </div>

          {/* Panel 2: Preprocessed Grayscale + Normalization */}
          <div className="hud-panel-interactive rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#00F5FF]">
                2. Grayscale & Normalisasi
              </span>
              <span className="text-[11px] font-mono text-[#00F5FF] tabular-nums">
                {resizeSize}×{resizeSize}
              </span>
            </div>
            <div className="aspect-square w-full rounded-lg border border-[#00F5FF]/60 bg-[#04070F] overflow-hidden shadow-[0_0_16px_rgba(0,245,255,0.15)] flex items-center justify-center">
              <canvas
                ref={grayCanvasRef}
                data-testid="canvas-preprocessed"
                className="w-full h-full object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              Luminansi rata-rata: {pipelineResult ? `${Math.round(pipelineResult.colorProfile.meanBrightness)} / 255` : '—'}
            </div>
          </div>

          {/* Panel 3: Sobel Gradient & Color Mask Heatmap */}
          <div className="hud-panel-interactive rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#FF00AA]">
                3. Mask & Gradien Sobel
              </span>
              <span className="text-[11px] font-mono text-[#FF00AA]">Gx, Gy</span>
            </div>
            <div className="aspect-square w-full rounded-lg border border-[#FF00AA]/50 bg-[#04070F] overflow-hidden shadow-[0_0_16px_rgba(255,0,170,0.14)] flex items-center justify-center">
              <canvas
                ref={sobelCanvasRef}
                data-testid="canvas-sobel"
                className="w-full h-full object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              {pipelineResult
                ? `Merah ${(pipelineResult.colorProfile.redRatio * 100).toFixed(0)}% · Biru ${(pipelineResult.colorProfile.blueRatio * 100).toFixed(0)}% · Kuning ${(pipelineResult.colorProfile.yellowRatio * 100).toFixed(0)}%`
                : '—'}
            </div>
          </div>

          {/* Panel 4: HOG Orientation Vector Field */}
          <div className="hud-panel-interactive rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#00FF9D]">
                4. Medan Vektor HOG
              </span>
              <span className="text-[11px] font-mono text-[#00FF9D] tabular-nums">
                Sel {cellSize}×{cellSize}
              </span>
            </div>
            <div className="aspect-square w-full rounded-lg border border-[#00FF9D]/55 bg-[#04070F] overflow-hidden shadow-[0_0_16px_rgba(0,255,157,0.14)] flex items-center justify-center">
              <canvas
                ref={hogCanvasRef}
                data-testid="canvas-hog"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              {pipelineResult
                ? `Grid ${pipelineResult.cellsX}×${pipelineResult.cellsY} sel · ${pipelineResult.dimensiHog}-D`
                : '—'}
            </div>
          </div>
        </div>
      </section>

      {/* Row 3: Classification Result + ECU Output + HOG 9-Bin Distribution Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Prediction + ECU Vehicle Control + Save Action */}
        <section className="lg:col-span-6 hud-panel rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-slate-400">
                  Hasil Klasifikasi SVM ({kernel})
                </div>
                <h3
                  data-testid="predicted-sign-name"
                  className="font-display text-2xl font-bold text-white mt-1"
                >
                  {best ? best.nama_rambu : '—'}
                </h3>
                <div className="flex items-center gap-2 text-xs font-mono text-[#00F5FF] mt-1">
                  <span>{best?.kode_rambu ?? '—'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{best?.kategori ?? '—'}</span>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-xs text-slate-400">Confidence</div>
                <div
                  data-testid="predicted-confidence"
                  className="font-mono text-3xl font-bold text-[#00F5FF] tabular-nums drop-shadow-[0_0_12px_rgba(0,245,255,0.45)]"
                >
                  {best ? `${best.confidence.toFixed(1)}%` : '—'}
                </div>
              </div>
            </div>

            {/* ECU Vehicle Action Box */}
            {best && (
              <div
                className={`rounded-xl border p-4 space-y-1.5 ${
                  best.ecuSeverity === 'critical'
                    ? 'border-[#FF00AA]/50 bg-[#FF00AA]/10'
                    : best.ecuSeverity === 'warning'
                      ? 'border-[#FFB800]/50 bg-[#FFB800]/10'
                      : 'border-[#00FF9D]/45 bg-[#00FF9D]/10'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                  <Cpu
                    className={`h-4 w-4 ${
                      best.ecuSeverity === 'critical'
                        ? 'text-[#FF00AA]'
                        : best.ecuSeverity === 'warning'
                          ? 'text-[#FFB800]'
                          : 'text-[#00FF9D]'
                    }`}
                  />
                  <span className="text-slate-200">
                    Keputusan Aksi Sistem Elektronika Kendaraan (ECU)
                  </span>
                </div>
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <Zap className="h-4 w-4 shrink-0 text-[#00F5FF]" />
                  <span>{best.ecuAction}</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{best.ecuDetail}</p>
              </div>
            )}

            {/* Top-3 Probabilities */}
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-slate-300">
                Probabilitas Top-3 Kelas Rambu
              </div>
              <div className="space-y-2">
                {pipelineResult?.top3Predictions.map((pred, idx) => (
                  <div key={pred.kode_rambu} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">
                        {idx + 1}. {pred.nama_rambu}{' '}
                        <span className="font-mono text-slate-400">({pred.kode_rambu})</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-100 tabular-nums">
                        {pred.confidence.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${Math.min(100, Math.max(2, pred.confidence))}%`,
                          background:
                            idx === 0
                              ? 'linear-gradient(90deg, #00F5FF, #00FF9D)'
                              : idx === 1
                                ? '#38bdf8'
                                : '#64748b',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-800">
            {saveFeedback && (
              <div className="flex items-center gap-2 rounded-lg border border-[#00FF9D]/40 bg-[#00FF9D]/10 px-3 py-2 text-xs text-[#00FF9D]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{saveFeedback}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveResult}
              disabled={!pipelineResult || isSaving}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#00F5FF] text-sm font-bold text-[#060913] hover:bg-[#33F7FF] shadow-[0_0_20px_rgba(0,245,255,0.25)] disabled:opacity-50 transition-all"
            >
              <Save className="h-4 w-4" />
              <span>
                {isSaving
                  ? 'Menyimpan Hasil...'
                  : 'Simpan Hasil Pengujian ke Google Sheets'}
              </span>
            </button>

            <div className="flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed">
              <ShieldAlert className="h-3.5 w-3.5 text-[#FFB800] shrink-0 mt-0.5" />
              <span>
                Hasil berupa prototipe indikatif untuk sistem elektronika kendaraan, bukan sertifikasi alat keselamatan jalan.
              </span>
            </div>
          </div>
        </section>

        {/* Right: Recharts 9-Bin HOG Distribution + Matematika 3 Formulas */}
        <section className="lg:col-span-6 hud-panel rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="font-display text-base font-semibold text-white">
                Distribusi Histogram Orientasi Gradien (9 Bin HOG)
              </h3>
              <span className="text-xs font-mono text-[#00FF9D]">0° – 160°</span>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Energi gradien ternormalisasi pada tiap sudut orientasi tepi dari citra yang sedang diuji.
            </p>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={pipelineResult?.globalOrientationBins ?? []}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="sudut"
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  />
                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    unit="%"
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(0, 245, 255, 0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0B1121',
                      borderColor: '#00F5FF',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                    formatter={(value) => [`${value}%`, 'Kontribusi Energi']}
                  />
                  <Bar dataKey="persentase" radius={[4, 4, 0, 0]}>
                    {(pipelineResult?.globalOrientationBins ?? []).map((entry, idx) => (
                      <Cell
                        key={`bin-${entry.sudut}`}
                        fill={idx % 2 === 0 ? '#00F5FF' : '#00FF9D'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Mathematical Formula Strip for Matematika 3 */}
          <div className="rounded-xl border border-slate-800 bg-[#060913] p-4 space-y-2.5">
            <div className="text-xs font-semibold text-[#00F5FF]">
              Formulasi Matematika 3 (Ekstraksi Gradien & Hyperplane SVM)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
              <div className="rounded-lg border border-slate-800 bg-[#0B1121] p-2.5">
                <div className="text-[10px] text-slate-400">Magnitudo Gradien</div>
                <div className="text-slate-100 mt-1">G = √(Gx² + Gy²)</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0B1121] p-2.5">
                <div className="text-[10px] text-slate-400">Sudut Orientasi</div>
                <div className="text-slate-100 mt-1">θ = arctan(Gy / Gx)</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0B1121] p-2.5">
                <div className="text-[10px] text-slate-400">Hyperplane SVM</div>
                <div className="text-slate-100 mt-1">w · x + b = 0</div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
