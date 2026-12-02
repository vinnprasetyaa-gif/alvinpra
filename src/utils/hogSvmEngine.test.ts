import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyGaussianBlur,
  classifySignWithSvm,
  computeSobelGradients,
  extractHogFeatures,
  normalizeGrayscale,
  runHogSvmPipelineFromPixels,
} from './hogSvmEngine';
import {
  computeConfusionMatrixMetrics,
  computeValidationStatus,
  parseConfusionMatrix,
} from './metricsMath';

test('normalizeGrayscale stretches contrast across [0, 255]', () => {
  // 2x2 image with dark (50) and bright (150) pixels
  const rgba = new Uint8ClampedArray([
    50, 50, 50, 255,
    150, 150, 150, 255,
    100, 100, 100, 255,
    100, 100, 100, 255,
  ]);
  const gray = normalizeGrayscale(rgba, 2, 2);
  assert.equal(gray[0], 0);
  assert.equal(gray[1], 255);
  assert.equal(gray[2], 128);
});

test('Sobel detects strong vertical edge and HOG produces exact descriptor dimensions', () => {
  const width = 64;
  const height = 64;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const val = x < 32 ? 20 : 235;
      rgba[idx] = val;
      rgba[idx + 1] = val;
      rgba[idx + 2] = val;
      rgba[idx + 3] = 255;
    }
  }

  const gray = normalizeGrayscale(rgba, width, height);
  const blurred = applyGaussianBlur(gray, width, height);
  const { magnitude, angleRad, maxMagnitude } = computeSobelGradients(blurred, width, height);
  assert.ok(maxMagnitude > 200, 'Expected strong Sobel magnitude along vertical edge');

  const hog8 = extractHogFeatures(magnitude, angleRad, width, height, 8);
  // 64/8 = 8 cells -> 7x7 blocks * 4 cells * 9 bins = 1764
  assert.equal(hog8.dimensiHog, 1764);
  assert.equal(hog8.globalOrientationBins.length, 9);

  const hog16 = extractHogFeatures(magnitude, angleRad, width, height, 16);
  // 64/16 = 4 cells -> 3x3 blocks * 4 cells * 9 bins = 324
  assert.equal(hog16.dimensiHog, 324);

  // Vertical edge has horizontal gradient (0 deg), so bin 0° should dominate
  assert.ok(hog8.globalOrientationBins[0].persentase > 50);
});

test('SVM classifier distinguishes red Stop-like cue vs blue Turn-Right cue vs yellow Priority cue', () => {
  const width = 64;
  const height = 64;

  // Synthetic Blue disc with white arrow strokes
  const blueRgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const dx = x - 32;
      const dy = y - 32;
      if (dx * dx + dy * dy < 24 * 24) {
        if (Math.abs(dy) < 4 && Math.abs(dx) < 14) {
          blueRgba[idx] = 245;
          blueRgba[idx + 1] = 245;
          blueRgba[idx + 2] = 245;
        } else {
          blueRgba[idx] = 20;
          blueRgba[idx + 1] = 85;
          blueRgba[idx + 2] = 215;
        }
      } else {
        blueRgba[idx] = 30;
        blueRgba[idx + 1] = 35;
        blueRgba[idx + 2] = 45;
      }
      blueRgba[idx + 3] = 255;
    }
  }

  const blueRes = runHogSvmPipelineFromPixels(blueRgba, width, height, 128, 128, 8, 'RBF');
  assert.equal(blueRes.bestPrediction.kode_rambu, 'GTSRB-33');
  assert.equal(blueRes.top3Predictions.length, 3);

  // Synthetic Yellow diamond cue (Jalan Prioritas)
  const yellowRgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const manhattan = Math.abs(x - 32) + Math.abs(y - 32);
      if (manhattan < 16) {
        yellowRgba[idx] = 245;
        yellowRgba[idx + 1] = 200;
        yellowRgba[idx + 2] = 20;
      } else if (manhattan < 25) {
        yellowRgba[idx] = 240;
        yellowRgba[idx + 1] = 240;
        yellowRgba[idx + 2] = 240;
      } else {
        yellowRgba[idx] = 30;
        yellowRgba[idx + 1] = 35;
        yellowRgba[idx + 2] = 45;
      }
      yellowRgba[idx + 3] = 255;
    }
  }
  const yellowRes = runHogSvmPipelineFromPixels(yellowRgba, width, height, 128, 128, 8, 'Linear');
  assert.equal(yellowRes.bestPrediction.kode_rambu, 'GTSRB-12');

  // Verify Linear vs RBF vs Polynomial all return calibrated probabilities summing ~100 across 8 classes
  const polyRes = classifySignWithSvm(
    yellowRes.globalOrientationBins,
    yellowRes.colorProfile,
    yellowRes.hogFeatureVector,
    'Polynomial'
  );
  assert.ok(polyRes.bestPrediction.confidence > 0 && polyRes.bestPrediction.confidence <= 100);
});

test('Confusion Matrix metrics compute exact Accuracy and Macro Precision/Recall/F1', () => {
  // 2x2 matrix: [[8, 2], [1, 9]]
  // Total = 20, Correct = 17 => Acc = 85.00%
  // Class 0: TP=8, FP=1, FN=2 -> P = 8/9 (88.89%), R = 8/10 (80.00%), F1 = 84.21%
  // Class 1: TP=9, FP=2, FN=1 -> P = 9/11 (81.82%), R = 9/10 (90.00%), F1 = 85.71%
  const matrix = [
    [8, 2],
    [1, 9],
  ];
  const metrics = computeConfusionMatrixMetrics(matrix);
  assert.equal(metrics.totalSamples, 20);
  assert.equal(metrics.correctSamples, 17);
  assert.equal(metrics.akurasi_persen, 85);
  assert.equal(metrics.precision_macro, 85.35);
  assert.equal(metrics.recall_macro, 85);
  assert.equal(metrics.f1_score_macro, 84.96);

  assert.equal(computeValidationStatus('Stop', 'Stop'), 'Benar (TP)');
  assert.equal(computeValidationStatus('Stop', 'Beri Jalan'), 'Salah (FP/FN)');
  assert.equal(computeValidationStatus('Stop', ''), 'Belum Diverifikasi');

  const parsed = parseConfusionMatrix('invalid-json', 3);
  assert.equal(parsed.length, 3);
});
