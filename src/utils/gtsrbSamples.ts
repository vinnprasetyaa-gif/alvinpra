import { ImagePipelineOutput } from '../types/signvision';

export interface BuiltinGtsrbSample {
  id: string;
  kode_rambu: string;
  nama_rambu: string;
  filename: string;
  render: (ctx: CanvasRenderingContext2D, size: number) => void;
}

function drawRoadBackdrop(ctx: CanvasRenderingContext2D, size: number, tint: string) {
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.6, '#334155');
  grad.addColorStop(1, tint);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle pole
  ctx.fillStyle = '#64748b';
  ctx.fillRect(size * 0.47, size * 0.65, size * 0.06, size * 0.35);
}

export const BUILTIN_GTSRB_SAMPLES: BuiltinGtsrbSample[] = [
  {
    id: 'sample-stop',
    kode_rambu: 'GTSRB-14',
    nama_rambu: 'Stop',
    filename: 'gtsrb_sample_stop.png',
    render: (ctx, s) => {
      drawRoadBackdrop(ctx, s, '#0f172a');
      const cx = s / 2;
      const cy = s / 2;
      const r = s * 0.38;
      // White outer octagon
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 8) + (i * Math.PI) / 4;
        const px = cx + r * Math.cos(a);
        const py = cy + r * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      // Red inner octagon
      const rIn = r * 0.9;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 8) + (i * Math.PI) / 4;
        const px = cx + rIn * Math.cos(a);
        const py = cy + rIn * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#dc2626';
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.round(s * 0.2)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('STOP', cx, cy + s * 0.01);
    },
  },
  {
    id: 'sample-speed30',
    kode_rambu: 'GTSRB-01',
    nama_rambu: 'Batas Kecepatan 30 km/jam',
    filename: 'gtsrb_sample_speed30.png',
    render: (ctx, s) => {
      drawRoadBackdrop(ctx, s, '#1e293b');
      const cx = s / 2;
      const cy = s / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.37, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.27, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = `700 ${Math.round(s * 0.27)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('30', cx, cy + s * 0.02);
    },
  },
  {
    id: 'sample-speed50',
    kode_rambu: 'GTSRB-02',
    nama_rambu: 'Batas Kecepatan 50 km/jam',
    filename: 'gtsrb_sample_speed50.png',
    render: (ctx, s) => {
      drawRoadBackdrop(ctx, s, '#1e293b');
      const cx = s / 2;
      const cy = s / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.37, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.27, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = `700 ${Math.round(s * 0.27)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('50', cx, cy + s * 0.02);
    },
  },
  {
    id: 'sample-noentry',
    kode_rambu: 'GTSRB-17',
    nama_rambu: 'Dilarang Masuk',
    filename: 'gtsrb_sample_dilarang_masuk.png',
    render: (ctx, s) => {
      drawRoadBackdrop(ctx, s, '#0f172a');
      const cx = s / 2;
      const cy = s / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.37, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - s * 0.24, cy - s * 0.065, s * 0.48, s * 0.13);
    },
  },
  {
    id: 'sample-yield',
    kode_rambu: 'GTSRB-13',
    nama_rambu: 'Beri Jalan',
    filename: 'gtsrb_sample_beri_jalan.png',
    render: (ctx, s) => {
      drawRoadBackdrop(ctx, s, '#1e293b');
      const cx = s / 2;
      const topY = s * 0.18;
      const botY = s * 0.84;
      const halfW = s * 0.38;

      ctx.beginPath();
      ctx.moveTo(cx - halfW, topY);
      ctx.lineTo(cx + halfW, topY);
      ctx.lineTo(cx, botY);
      ctx.closePath();
      ctx.fillStyle = '#dc2626';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - halfW * 0.65, topY + s * 0.08);
      ctx.lineTo(cx + halfW * 0.65, topY + s * 0.08);
      ctx.lineTo(cx, botY - s * 0.12);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
    },
  },
  {
    id: 'sample-priority',
    kode_rambu: 'GTSRB-12',
    nama_rambu: 'Jalan Prioritas',
    filename: 'gtsrb_sample_prioritas.png',
    render: (ctx, s) => {
      drawRoadBackdrop(ctx, s, '#0f172a');
      const cx = s / 2;
      const cy = s / 2;
      const rOuter = s * 0.39;
      const rInner = s * 0.25;

      // White diamond
      ctx.beginPath();
      ctx.moveTo(cx, cy - rOuter);
      ctx.lineTo(cx + rOuter, cy);
      ctx.lineTo(cx, cy + rOuter);
      ctx.lineTo(cx - rOuter, cy);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      // Black border hairline
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1.5, s * 0.018);
      ctx.stroke();

      // Yellow inner diamond
      ctx.beginPath();
      ctx.moveTo(cx, cy - rInner);
      ctx.lineTo(cx + rInner, cy);
      ctx.lineTo(cx, cy + rInner);
      ctx.lineTo(cx - rInner, cy);
      ctx.closePath();
      ctx.fillStyle = '#facc15';
      ctx.fill();
    },
  },
  {
    id: 'sample-roadwork',
    kode_rambu: 'GTSRB-25',
    nama_rambu: 'Peringatan Pekerjaan Jalan',
    filename: 'gtsrb_sample_pekerjaan_jalan.png',
    render: (ctx, s) => {
      drawRoadBackdrop(ctx, s, '#1e293b');
      const cx = s / 2;
      const topY = s * 0.14;
      const botY = s * 0.80;
      const halfW = s * 0.38;

      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx + halfW, botY);
      ctx.lineTo(cx - halfW, botY);
      ctx.closePath();
      ctx.fillStyle = '#dc2626';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, topY + s * 0.12);
      ctx.lineTo(cx + halfW * 0.66, botY - s * 0.08);
      ctx.lineTo(cx - halfW * 0.66, botY - s * 0.08);
      ctx.closePath();
      ctx.fillStyle = '#f8fafc';
      ctx.fill();

      // Silhouette mound & worker
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.02, botY - s * 0.10);
      ctx.lineTo(cx + s * 0.16, botY - s * 0.10);
      ctx.lineTo(cx + s * 0.07, botY - s * 0.22);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx - s * 0.07, botY - s * 0.33, s * 0.038, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - s * 0.095, botY - s * 0.28, s * 0.055, s * 0.16);
    },
  },
  {
    id: 'sample-turnright',
    kode_rambu: 'GTSRB-33',
    nama_rambu: 'Wajib Belok Kanan',
    filename: 'gtsrb_sample_belok_kanan.png',
    render: (ctx, s) => {
      drawRoadBackdrop(ctx, s, '#0f172a');
      const cx = s / 2;
      const cy = s / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.37, 0, Math.PI * 2);
      ctx.fillStyle = '#1d4ed8';
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = s * 0.085;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.10, cy + s * 0.20);
      ctx.lineTo(cx - s * 0.10, cy - s * 0.02);
      ctx.lineTo(cx + s * 0.16, cy - s * 0.02);
      ctx.stroke();

      // Arrowhead right
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.24, cy - s * 0.02);
      ctx.lineTo(cx + s * 0.08, cy - s * 0.13);
      ctx.lineTo(cx + s * 0.08, cy + s * 0.09);
      ctx.closePath();
      ctx.fill();
    },
  },
];

/**
 * Renders the 4-panel HUD visualization canvases from a pipeline output.
 */
export function renderHudPanels(
  result: ImagePipelineOutput,
  grayCanvas: HTMLCanvasElement | null,
  sobelCanvas: HTMLCanvasElement | null,
  hogCanvas: HTMLCanvasElement | null
): void {
  const { width, height, grayscaleNormalized, edgeMaskIntensity, cellDescriptors, cellSize, cellsX, cellsY } =
    result;

  // Panel 2: Preprocessed Grayscale + Normalized Intensity
  if (grayCanvas) {
    grayCanvas.width = width;
    grayCanvas.height = height;
    const gctx = grayCanvas.getContext('2d');
    if (gctx) {
      const img = gctx.createImageData(width, height);
      for (let i = 0; i < width * height; i++) {
        const v = grayscaleNormalized[i];
        img.data[i * 4] = v;
        img.data[i * 4 + 1] = v;
        img.data[i * 4 + 2] = v;
        img.data[i * 4 + 3] = 255;
      }
      gctx.putImageData(img, 0, 0);
    }
  }

  // Panel 3: Sobel Gradient & Edge Mask Heatmap (Dark #04070F -> Electric Cyan -> Neon Magenta)
  if (sobelCanvas) {
    sobelCanvas.width = width;
    sobelCanvas.height = height;
    const sctx = sobelCanvas.getContext('2d');
    if (sctx) {
      const img = sctx.createImageData(width, height);
      for (let i = 0; i < width * height; i++) {
        const t = edgeMaskIntensity[i];
        let r = 4;
        let g = 7;
        let b = 15;
        if (t > 0.08) {
          if (t < 0.45) {
            const k = (t - 0.08) / 0.37;
            // #04070F -> #00F5FF (Electric Cyan)
            r = Math.round(4 * (1 - k));
            g = Math.round(7 + 238 * k);
            b = Math.round(15 + 240 * k);
          } else {
            const k = (t - 0.45) / 0.55;
            // #00F5FF -> #FF00AA (Neon Magenta)
            r = Math.round(255 * k);
            g = Math.round(245 * (1 - k));
            b = Math.round(255 - 85 * k);
          }
        }
        img.data[i * 4] = r;
        img.data[i * 4 + 1] = g;
        img.data[i * 4 + 2] = b;
        img.data[i * 4 + 3] = 255;
      }
      sctx.putImageData(img, 0, 0);
    }
  }

  // Panel 4: HOG Orientation Vector Field (High-res HUD render at 256x256)
  if (hogCanvas) {
    const hudSize = 256;
    hogCanvas.width = hudSize;
    hogCanvas.height = hudSize;
    const hctx = hogCanvas.getContext('2d');
    if (hctx) {
      hctx.fillStyle = '#04070F';
      hctx.fillRect(0, 0, hudSize, hudSize);

      const scaleX = hudSize / width;
      const scaleY = hudSize / height;
      const drawCellW = cellSize * scaleX;
      const drawCellH = cellSize * scaleY;

      // Subtle dark cell grid
      hctx.strokeStyle = 'rgba(30, 41, 59, 0.75)';
      hctx.lineWidth = 1;
      for (let cx = 0; cx <= cellsX; cx++) {
        const x = Math.round(cx * drawCellW) + 0.5;
        hctx.beginPath();
        hctx.moveTo(x, 0);
        hctx.lineTo(x, hudSize);
        hctx.stroke();
      }
      for (let cy = 0; cy <= cellsY; cy++) {
        const y = Math.round(cy * drawCellH) + 0.5;
        hctx.beginPath();
        hctx.moveTo(0, y);
        hctx.lineTo(hudSize, y);
        hctx.stroke();
      }

      const maxCellEnergy = Math.max(...cellDescriptors.map((c) => c.energy), 1);
      const binWidthRad = Math.PI / 9;

      for (const cell of cellDescriptors) {
        const cx = (cell.col + 0.5) * drawCellW;
        const cy = (cell.row + 0.5) * drawCellH;
        const cellMaxBin = Math.max(...cell.bins, 1e-3);

        // Draw top orientation spokes in cell
        for (let b = 0; b < 9; b++) {
          const val = cell.bins[b];
          const norm = val / maxCellEnergy;
          if (norm < 0.04) continue;

          // Edge stroke orientation = gradient + 90 deg
          const angle = (b + 0.5) * binWidthRad + Math.PI / 2;
          const len = (Math.min(drawCellW, drawCellH) * 0.44) * Math.min(1, (val / cellMaxBin) * 0.75 + norm * 0.55);
          const dx = Math.cos(angle) * len;
          const dy = Math.sin(angle) * len;

          const isDominant = val === cellMaxBin;
          hctx.strokeStyle = isDominant
            ? `rgba(0, 255, 157, ${Math.min(1, 0.45 + norm * 1.4)})`
            : `rgba(0, 245, 255, ${Math.min(0.85, 0.2 + norm * 1.1)})`;
          hctx.lineWidth = isDominant ? 1.8 : 1.0;

          hctx.beginPath();
          hctx.moveTo(cx - dx, cy - dy);
          hctx.lineTo(cx + dx, cy + dy);
          hctx.stroke();
        }
      }
    }
  }
}
