import { ConfusionMatrixMetrics, HistoriPengujian, ValidationStatus } from '../types/signvision';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeValidationStatus(
  kelasPrediksi: string,
  labelAktual: string
): ValidationStatus {
  const cleanActual = (labelAktual || '').trim();
  if (!cleanActual) {
    return 'Belum Diverifikasi';
  }
  return cleanActual.toLowerCase() === kelasPrediksi.trim().toLowerCase()
    ? 'Benar (TP)'
    : 'Salah (FP/FN)';
}

export function parseConfusionMatrix(jsonStr: string, fallbackSize = 8): number[][] {
  try {
    const parsed = JSON.parse(jsonStr);
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every((row) => Array.isArray(row) && row.length === parsed.length)
    ) {
      return parsed.map((row: unknown[]) => row.map((v: unknown) => Math.max(0, Number(v) || 0)));
    }
  } catch {
    // Fallback below
  }
  return Array.from({ length: fallbackSize }, (_, r) =>
    Array.from({ length: fallbackSize }, (_, c) => (r === c ? 10 : 0))
  );
}

/**
 * Computes Accuracy, Macro Precision, Macro Recall, and Macro F1-Score
 * from an N x N confusion matrix where rows = Actual (Ground Truth)
 * and columns = Predicted class.
 */
export function computeConfusionMatrixMetrics(matrix: number[][]): ConfusionMatrixMetrics {
  const n = matrix.length;
  if (n === 0) {
    return {
      totalSamples: 0,
      correctSamples: 0,
      akurasi_persen: 0,
      precision_macro: 0,
      recall_macro: 0,
      f1_score_macro: 0,
      perClass: [],
    };
  }

  let totalSamples = 0;
  let correctSamples = 0;
  const perClass: ConfusionMatrixMetrics['perClass'] = [];

  let totalPrecision = 0;
  let totalRecall = 0;
  let totalF1 = 0;

  for (let i = 0; i < n; i++) {
    let tp = 0;
    let fn = 0;
    let fp = 0;
    let rowSum = 0;

    for (let j = 0; j < n; j++) {
      const val = Number(matrix[i]?.[j] ?? 0);
      rowSum += val;
      totalSamples += val;
      if (i === j) {
        tp = val;
        correctSamples += val;
      } else {
        fn += val;
      }
    }

    for (let r = 0; r < n; r++) {
      if (r !== i) {
        fp += Number(matrix[r]?.[i] ?? 0);
      }
    }

    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    totalPrecision += precision * 100;
    totalRecall += recall * 100;
    totalF1 += f1 * 100;

    perClass.push({
      index: i,
      tp,
      fp,
      fn,
      precision: round2(precision * 100),
      recall: round2(recall * 100),
      f1: round2(f1 * 100),
      support: rowSum,
    });
  }

  const akurasi = totalSamples > 0 ? (correctSamples / totalSamples) * 100 : 0;
  const activeClasses = perClass.filter((c) => c.support > 0 || c.fp > 0);
  const denom = activeClasses.length > 0 ? activeClasses.length : n;

  const precisionMacro = totalPrecision / denom;
  const recallMacro = totalRecall / denom;
  const f1Macro = totalF1 / denom;

  return {
    totalSamples,
    correctSamples,
    akurasi_persen: round2(akurasi),
    precision_macro: round2(precisionMacro),
    recall_macro: round2(recallMacro),
    f1_score_macro: round2(f1Macro),
    perClass,
  };
}

export function buildConfusionMatrixFromHistory(
  histori: HistoriPengujian[],
  classNames: string[]
): number[][] {
  const n = classNames.length;
  const matrix = Array.from({ length: n }, () => Array.from({ length: n }, () => 0));
  const indexMap = new Map<string, number>();
  classNames.forEach((name, idx) => indexMap.set(name.toLowerCase(), idx));

  for (const item of histori) {
    if (!item.label_aktual) continue;
    const actualIdx = indexMap.get(item.label_aktual.toLowerCase());
    const predIdx = indexMap.get(item.kelas_prediksi.toLowerCase());
    if (actualIdx !== undefined && predIdx !== undefined) {
      matrix[actualIdx][predIdx] += 1;
    }
  }
  return matrix;
}
