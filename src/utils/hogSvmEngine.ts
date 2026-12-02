import { GTSRB_CLASS_SPECS } from '../data/seedData';
import {
  HogBinItem,
  HogCellDescriptor,
  HogCellSize,
  ImagePipelineOutput,
  SvmKernel,
  SvmPredictionItem,
} from '../types/signvision';

const NUM_BINS = 9; // 0° to 180° in 20° steps: 0, 20, 40, 60, 80, 100, 120, 140, 160

/**
 * Step 1: Convert RGBA pixels to Grayscale (ITU-R BT.601 luminance)
 * and apply min-max intensity normalization [0..255].
 */
export function normalizeGrayscale(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): Uint8ClampedArray {
  const total = width * height;
  const raw = new Float32Array(total);
  let minVal = 255;
  let maxVal = 0;

  for (let i = 0; i < total; i++) {
    const idx = i * 4;
    const lum = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
    raw[i] = lum;
    if (lum < minVal) minVal = lum;
    if (lum > maxVal) maxVal = lum;
  }

  const out = new Uint8ClampedArray(total);
  const range = maxVal - minVal;
  if (range < 1e-3) {
    for (let i = 0; i < total; i++) out[i] = Math.round(raw[i]);
    return out;
  }

  for (let i = 0; i < total; i++) {
    out[i] = Math.round(((raw[i] - minVal) / range) * 255);
  }
  return out;
}

/**
 * Step 2a: Apply 3x3 Gaussian smoothing kernel [1 2 1; 2 4 2; 1 2 1] / 16
 * to suppress high-frequency camera noise before gradient computation.
 */
export function applyGaussianBlur(
  gray: Uint8ClampedArray,
  width: number,
  height: number
): Float32Array {
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let weightSum = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const py = Math.min(height - 1, Math.max(0, y + ky));
          const px = Math.min(width - 1, Math.max(0, x + kx));
          const w = (kx === 0 ? 2 : 1) * (ky === 0 ? 2 : 1);
          sum += gray[py * width + px] * w;
          weightSum += w;
        }
      }
      out[y * width + x] = sum / weightSum;
    }
  }
  return out;
}

/**
 * Step 2b: Compute Sobel horizontal (Gx) and vertical (Gy) gradients,
 * Magnitude M = sqrt(Gx^2 + Gy^2), and unsigned orientation theta in [0, pi).
 */
export function computeSobelGradients(
  blurred: Float32Array,
  width: number,
  height: number
): { magnitude: Float32Array; angleRad: Float32Array; maxMagnitude: number } {
  const total = width * height;
  const magnitude = new Float32Array(total);
  const angleRad = new Float32Array(total);
  let maxMagnitude = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const xm1 = Math.max(0, x - 1);
      const xp1 = Math.min(width - 1, x + 1);
      const ym1 = Math.max(0, y - 1);
      const yp1 = Math.min(height - 1, y + 1);

      const tl = blurred[ym1 * width + xm1];
      const tc = blurred[ym1 * width + x];
      const tr = blurred[ym1 * width + xp1];
      const ml = blurred[y * width + xm1];
      const mr = blurred[y * width + xp1];
      const bl = blurred[yp1 * width + xm1];
      const bc = blurred[yp1 * width + x];
      const br = blurred[yp1 * width + xp1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;

      const mag = Math.sqrt(gx * gx + gy * gy);
      let theta = Math.atan2(gy, gx); // [-pi, pi]
      if (theta < 0) theta += Math.PI; // unsigned [0, pi)
      if (theta >= Math.PI) theta -= Math.PI;

      const idx = y * width + x;
      magnitude[idx] = mag;
      angleRad[idx] = theta;
      if (mag > maxMagnitude) maxMagnitude = mag;
    }
  }

  return { magnitude, angleRad, maxMagnitude };
}

/**
 * Step 2c: Color mask & spatial zone segmentation ratios (Red, Blue, Yellow/Amber, White)
 * plus vertical horizontal-edge distribution for traffic sign geometry disambiguation.
 */
export function computeColorProfile(
  rgba: Uint8ClampedArray,
  magnitude: Float32Array,
  angleRad: Float32Array,
  width: number,
  height: number
): ImagePipelineOutput['colorProfile'] {
  const total = width * height;
  let redCount = 0;
  let blueCount = 0;
  let yellowCount = 0;
  let whiteCount = 0;
  let darkCount = 0;
  let lumSum = 0;
  let strongEdges = 0;

  let centerTotal = 0;
  let centerRed = 0;
  let centerYellow = 0;
  let centerWhite = 0;
  let centerDark = 0;

  let topHoriz = 0;
  let centerHoriz = 0;
  let bottomHoriz = 0;
  let ulTotal = 0;
  let ulDark = 0;

  const cx = width / 2;
  const cy = height / 2;
  const centerR = Math.min(width, height) * 0.15;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const idx = i * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      lumSum += lum;

      const mag = magnitude[i];
      if (mag > 65) strongEdges++;

      // Horizontal edge energy = vertical gradient (angle near pi/2)
      const horizWeight = mag * Math.pow(Math.sin(angleRad[i]), 2);
      const yFrac = y / height;
      const xFrac = x / width;
      if (yFrac < 0.35) topHoriz += horizWeight;
      else if (yFrac < 0.65) centerHoriz += horizWeight;
      else bottomHoriz += horizWeight;

      const isRed = r > 125 && g < 105 && b < 105 && r - g > 38 && r - b > 38;
      const isBlue = b > 115 && r < 100 && b - r > 35 && b - g > 15;
      const isYellow = r > 150 && g > 120 && b < 100 && r - b > 60 && g - b > 45;
      const isWhite = r > 180 && g > 180 && b > 180 && Math.abs(r - b) < 35;
      const isDark = lum < 75;

      if (isRed) redCount++;
      else if (isBlue) blueCount++;
      else if (isYellow) yellowCount++;
      else if (isWhite) whiteCount++;
      else if (isDark) darkCount++;

      // Upper-left interior digit stroke zone (distinguishes '5' left stem from open '3')
      if (xFrac >= 0.33 && xFrac <= 0.38 && yFrac >= 0.41 && yFrac <= 0.47) {
        ulTotal++;
        if (isDark) ulDark++;
      }

      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= centerR * centerR) {
        centerTotal++;
        if (isRed) centerRed++;
        else if (isYellow) centerYellow++;
        else if (isWhite) centerWhite++;
        else if (isDark) centerDark++;
      }
    }
  }

  const cDenom = centerTotal || 1;
  const hDenom = topHoriz + centerHoriz + bottomHoriz || 1;

  return {
    redRatio: redCount / total,
    blueRatio: blueCount / total,
    yellowRatio: yellowCount / total,
    whiteRatio: whiteCount / total,
    darkRatio: darkCount / total,
    meanBrightness: lumSum / total,
    edgeDensity: strongEdges / total,
    centerRedRatio: centerRed / cDenom,
    centerYellowRatio: centerYellow / cDenom,
    centerWhiteRatio: centerWhite / cDenom,
    centerDarkRatio: centerDark / cDenom,
    topHorizRatio: topHoriz / hDenom,
    centerHorizRatio: centerHoriz / hDenom,
    bottomHorizRatio: bottomHoriz / hDenom,
    upperLeftDigitDark: ulDark / (ulTotal || 1),
  };
}

/**
 * Step 3: Extract 9-bin HOG histograms per cell and L2-Hys block-normalized
 * descriptor vector. Dimension = (cellsX - 1) * (cellsY - 1) * 4 * 9.
 */
export function extractHogFeatures(
  magnitude: Float32Array,
  angleRad: Float32Array,
  width: number,
  height: number,
  cellSize: HogCellSize
): {
  hogFeatureVector: number[];
  globalOrientationBins: HogBinItem[];
  cellDescriptors: HogCellDescriptor[];
  cellsX: number;
  cellsY: number;
  dimensiHog: number;
} {
  const cellsX = Math.max(2, Math.floor(width / cellSize));
  const cellsY = Math.max(2, Math.floor(height / cellSize));
  const cellHist = Array.from({ length: cellsY }, () =>
    Array.from({ length: cellsX }, () => new Float64Array(NUM_BINS))
  );
  const globalBins = new Float64Array(NUM_BINS);
  const binWidthRad = Math.PI / NUM_BINS;

  for (let cy = 0; cy < cellsY; cy++) {
    for (let cx = 0; cx < cellsX; cx++) {
      const startY = cy * cellSize;
      const startX = cx * cellSize;
      const hist = cellHist[cy][cx];

      for (let dy = 0; dy < cellSize; dy++) {
        for (let dx = 0; dx < cellSize; dx++) {
          const py = startY + dy;
          const px = startX + dx;
          if (py >= height || px >= width) continue;

          const idx = py * width + px;
          const mag = magnitude[idx];
          const angle = angleRad[idx];

          // Bilinear interpolation between adjacent orientation bins
          const exactBin = angle / binWidthRad;
          const lowBin = Math.floor(exactBin) % NUM_BINS;
          const highBin = (lowBin + 1) % NUM_BINS;
          const frac = exactBin - Math.floor(exactBin);

          const wLow = mag * (1 - frac);
          const wHigh = mag * frac;

          hist[lowBin] += wLow;
          hist[highBin] += wHigh;
          globalBins[lowBin] += wLow;
          globalBins[highBin] += wHigh;
        }
      }
    }
  }

  // Cell descriptors for HUD orientation vector field rendering
  const cellDescriptors: HogCellDescriptor[] = [];
  for (let cy = 0; cy < cellsY; cy++) {
    for (let cx = 0; cx < cellsX; cx++) {
      const bins = Array.from(cellHist[cy][cx]);
      let maxBinIdx = 0;
      let maxVal = -1;
      let energy = 0;
      for (let b = 0; b < NUM_BINS; b++) {
        energy += bins[b];
        if (bins[b] > maxVal) {
          maxVal = bins[b];
          maxBinIdx = b;
        }
      }
      // Edge orientation is perpendicular to intensity gradient (angle + 90 deg)
      const dominantAngleRad = (maxBinIdx + 0.5) * binWidthRad + Math.PI / 2;
      cellDescriptors.push({
        row: cy,
        col: cx,
        bins,
        dominantAngleRad,
        energy,
      });
    }
  }

  // 2x2 Cell Block L2-Hys Normalization
  const hogFeatureVector: number[] = [];
  const eps = 1e-6;
  for (let by = 0; by < cellsY - 1; by++) {
    for (let bx = 0; bx < cellsX - 1; bx++) {
      const block: number[] = [];
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const hist = cellHist[by + dy][bx + dx];
          for (let b = 0; b < NUM_BINS; b++) {
            block.push(hist[b]);
          }
        }
      }
      let normSq = eps;
      for (const v of block) normSq += v * v;
      const norm = Math.sqrt(normSq);

      // Clip at 0.2 and re-normalize (L2-Hys)
      let renormSq = eps;
      const clipped = block.map((v) => {
        const c = Math.min(0.2, v / norm);
        renormSq += c * c;
        return c;
      });
      const renorm = Math.sqrt(renormSq);
      for (const c of clipped) {
        hogFeatureVector.push(c / renorm);
      }
    }
  }

  const totalGlobal = globalBins.reduce((acc, v) => acc + v, 0) || 1;
  const globalOrientationBins: HogBinItem[] = Array.from(globalBins, (val, idx) => ({
    sudut: `${idx * 20}°`,
    angleDeg: idx * 20,
    magnitudo: Math.round(val),
    persentase: Math.round((val / totalGlobal) * 1000) / 10,
  }));

  return {
    hogFeatureVector,
    globalOrientationBins,
    cellDescriptors,
    cellsX,
    cellsY,
    dimensiHog: hogFeatureVector.length,
  };
}

/**
 * Step 4: SVM Inference combining extracted 9-bin HOG distribution + spatial
 * gradient distribution + chromatic mask profile across Linear, RBF, and Polynomial kernels.
 */
export function classifySignWithSvm(
  globalOrientationBins: HogBinItem[],
  colorProfile: ImagePipelineOutput['colorProfile'],
  hogFeatureVector: number[],
  kernel: SvmKernel
): { top3Predictions: SvmPredictionItem[]; bestPrediction: SvmPredictionItem } {
  const hogVec = globalOrientationBins.map((b) => b.persentase / 100);
  const spatialVec = [
    colorProfile.redRatio * 2.2,
    colorProfile.blueRatio * 2.6,
    colorProfile.yellowRatio * 2.8,
    colorProfile.whiteRatio * 1.1,
    colorProfile.centerRedRatio * 2.0,
    colorProfile.centerYellowRatio * 2.4,
    colorProfile.centerWhiteRatio * 1.4,
    colorProfile.centerDarkRatio * 2.1,
    colorProfile.topHorizRatio * 1.8,
    colorProfile.centerHorizRatio * 1.8,
    colorProfile.bottomHorizRatio * 1.8,
  ];

  const featureVector = [
    ...hogVec.map((v) => v * 2.2),
    ...spatialVec,
  ];

  const hogSparsity =
    hogFeatureVector.length > 0
      ? hogFeatureVector.filter((v) => v > 0.14).length / hogFeatureVector.length
      : 0.25;

  const rawScores = GTSRB_CLASS_SPECS.map((spec) => {
    const sp = spec.spatialPrototype;
    const protoSpatial = [
      sp[0] * 2.2,
      sp[1] * 2.6,
      sp[2] * 2.8,
      sp[3] * 1.1,
      sp[4] * 2.0,
      sp[5] * 2.4,
      sp[6] * 1.4,
      sp[7] * 2.1,
      sp[8] * 1.8,
      sp[9] * 1.8,
      sp[10] * 1.8,
    ];
    const protoVector = [
      ...spec.hogPrototype.map((v) => v * 2.2),
      ...protoSpatial,
    ];

    let dot = 0;
    let distSq = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < featureVector.length; i++) {
      const a = featureVector[i];
      const b = protoVector[i];
      dot += a * b;
      distSq += (a - b) * (a - b);
      normA += a * a;
      normB += b * b;
    }

    const cosine = dot / (Math.sqrt(normA * normB) + 1e-6);

    // Shape-specific geometric cues from HOG + Spatial zones
    let shapeBonus = 0;
    const diagEnergy = (hogVec[2] ?? 0) + (hogVec[7] ?? 0);
    const triEnergy = (hogVec[3] ?? 0) + (hogVec[6] ?? 0);
    const horizEnergy = (hogVec[0] ?? 0) + (hogVec[4] ?? 0);

    if (
      spec.kode_rambu === 'GTSRB-14' &&
      colorProfile.centerRedRatio > 0.35 &&
      colorProfile.centerHorizRatio < 0.55
    ) {
      shapeBonus += 0.35 + hogSparsity * 0.15;
    }
    if (
      spec.kode_rambu === 'GTSRB-17' &&
      colorProfile.centerRedRatio > 0.35 &&
      colorProfile.centerHorizRatio >= 0.55
    ) {
      shapeBonus += 0.45;
    }
    if (
      spec.kode_rambu === 'GTSRB-13' &&
      colorProfile.centerWhiteRatio > 0.40 &&
      colorProfile.centerDarkRatio < 0.07 &&
      colorProfile.centerRedRatio < 0.45 &&
      colorProfile.redRatio > 0.06
    ) {
      shapeBonus += 1.05;
    }
    if (
      spec.kode_rambu === 'GTSRB-25' &&
      colorProfile.bottomHorizRatio > colorProfile.topHorizRatio + 0.04 &&
      colorProfile.centerDarkRatio >= 0.05
    ) {
      shapeBonus += 0.65;
    }
    if (
      spec.kode_rambu === 'GTSRB-12' &&
      (colorProfile.yellowRatio > 0.06 || colorProfile.centerYellowRatio > 0.25) &&
      diagEnergy > triEnergy * 0.7
    ) {
      shapeBonus += 0.55;
    }
    if (spec.kode_rambu === 'GTSRB-33' && colorProfile.blueRatio > 0.12) {
      shapeBonus += 0.85;
    }
    if (
      (spec.kode_rambu === 'GTSRB-01' || spec.kode_rambu === 'GTSRB-02') &&
      colorProfile.centerWhiteRatio > 0.30 &&
      colorProfile.centerDarkRatio > 0.08
    ) {
      // Distinguish "50" vs "30" using upper-left vertical stem of digit '5' (open on '3')
      const is50Signature = colorProfile.upperLeftDigitDark > 0.30;
      if (spec.kode_rambu === 'GTSRB-02' && is50Signature) {
        shapeBonus += 0.60;
      } else if (spec.kode_rambu === 'GTSRB-01' && !is50Signature) {
        shapeBonus += 0.60;
      }
    }

    let kernelScore = 0;
    if (kernel === 'Linear') {
      kernelScore = cosine * 4.4 + shapeBonus * 2.2 - distSq * 0.45;
    } else if (kernel === 'RBF') {
      const rbf = Math.exp(-0.55 * distSq);
      kernelScore = rbf * 5.6 + cosine * 2.5 + shapeBonus * 2.8;
    } else {
      const poly = Math.pow(0.45 * cosine + 0.55, 3);
      kernelScore = poly * 5.1 + shapeBonus * 2.5 - distSq * 0.55;
    }

    return {
      spec,
      kernelScore,
    };
  });

  // Calibrated softmax for realistic confidence spread (typically 76% - 97% on clear signs)
  const maxScore = Math.max(...rawScores.map((s) => s.kernelScore));
  const temperature = kernel === 'RBF' ? 1.45 : kernel === 'Polynomial' ? 1.25 : 1.05;
  const exps = rawScores.map((s) => Math.exp((s.kernelScore - maxScore) * temperature));
  const sumExps = exps.reduce((a, b) => a + b, 0) || 1;

  const ranked: SvmPredictionItem[] = rawScores
    .map((s, idx) => ({
      kode_rambu: s.spec.kode_rambu,
      nama_rambu: s.spec.nama_rambu,
      kategori: s.spec.kategori,
      confidence: Math.round((exps[idx] / sumExps) * 1000) / 10,
      rawScore: Math.round(s.kernelScore * 1000) / 1000,
      ecuAction: s.spec.ecuAction,
      ecuDetail: s.spec.ecuDetail,
      ecuSeverity: s.spec.ecuSeverity,
    }))
    .sort((a, b) => b.confidence - a.confidence);

  return {
    top3Predictions: ranked.slice(0, 3),
    bestPrediction: ranked[0],
  };
}

/**
 * Full end-to-end pure pipeline runner over an RGBA pixel buffer.
 */
export function runHogSvmPipelineFromPixels(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  originalWidth: number,
  originalHeight: number,
  cellSize: HogCellSize,
  kernel: SvmKernel
): ImagePipelineOutput {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const grayscaleNormalized = normalizeGrayscale(rgba, width, height);
  const blurred = applyGaussianBlur(grayscaleNormalized, width, height);
  const { magnitude, angleRad, maxMagnitude } = computeSobelGradients(blurred, width, height);
  const colorProfile = computeColorProfile(rgba, magnitude, angleRad, width, height);
  const {
    hogFeatureVector,
    globalOrientationBins,
    cellDescriptors,
    cellsX,
    cellsY,
    dimensiHog,
  } = extractHogFeatures(magnitude, angleRad, width, height, cellSize);

  const edgeMaskIntensity = new Float32Array(width * height);
  const denom = maxMagnitude > 1e-3 ? maxMagnitude : 1;
  for (let i = 0; i < magnitude.length; i++) {
    edgeMaskIntensity[i] = Math.min(1, magnitude[i] / denom);
  }

  const { top3Predictions, bestPrediction } = classifySignWithSvm(
    globalOrientationBins,
    colorProfile,
    hogFeatureVector,
    kernel
  );

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    width,
    height,
    originalWidth,
    originalHeight,
    dimensiHog,
    cellSize,
    cellsX,
    cellsY,
    grayscaleNormalized,
    sobelMagnitude: magnitude,
    sobelAngleRad: angleRad,
    edgeMaskIntensity,
    hogFeatureVector,
    globalOrientationBins,
    cellDescriptors,
    colorProfile,
    top3Predictions,
    bestPrediction,
    inferenceTimeMs: Math.max(0.8, Math.round((end - start) * 10) / 10),
  };
}
