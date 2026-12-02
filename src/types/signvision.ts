export type SvmKernel = 'Linear' | 'RBF' | 'Polynomial';
export type ResizeResolution = 32 | 64;
export type HogCellSize = 8 | 16;
export type ValidationStatus = 'Benar (TP)' | 'Salah (FP/FN)' | 'Belum Diverifikasi';

export type NavTab = 'workspace' | 'experiments' | 'history' | 'dataset';

export interface HistoriPengujian {
  kode_uji: string;
  tanggal: string;
  nama_file_citra: string;
  resolusi_awal: string;
  dimensi_hog: number;
  kernel_svm: SvmKernel;
  kelas_prediksi: string;
  kode_rambu: string;
  confidence_persen: number;
  label_aktual: string;
  status_validasi: ValidationStatus;
  waktu_inferensi_ms: number;
  catatan: string;
}

export interface DatasetRambu {
  kode_rambu: string;
  nama_rambu: string;
  kategori: string;
  jumlah_train: number;
  jumlah_test: number;
  sumber_data: string;
}

export interface EvaluasiModel {
  id_eksperimen: string;
  tanggal: string;
  nama_model: string;
  param_hog: string;
  kernel_svm: SvmKernel;
  akurasi_persen: number;
  precision_macro: number;
  recall_macro: number;
  f1_score_macro: number;
  confusion_matrix_json: string;
}

export interface DashboardApiResponse {
  status: 'success' | 'error';
  message?: string;
  proyek?: string;
  metode?: string;
  histori: HistoriPengujian[];
  dataset: DatasetRambu[];
  evaluasi: EvaluasiModel[];
}

export interface HogBinItem {
  sudut: string;
  angleDeg: number;
  magnitudo: number;
  persentase: number;
}

export interface HogCellDescriptor {
  row: number;
  col: number;
  bins: number[]; // 9 orientation bins (0..160 deg)
  dominantAngleRad: number;
  energy: number;
}

export interface SvmPredictionItem {
  kode_rambu: string;
  nama_rambu: string;
  kategori: string;
  confidence: number;
  rawScore: number;
  ecuAction: string;
  ecuDetail: string;
  ecuSeverity: 'critical' | 'warning' | 'nominal';
}

export interface ImagePipelineOutput {
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  dimensiHog: number;
  cellSize: HogCellSize;
  cellsX: number;
  cellsY: number;
  grayscaleNormalized: Uint8ClampedArray;
  sobelMagnitude: Float32Array;
  sobelAngleRad: Float32Array;
  edgeMaskIntensity: Float32Array;
  hogFeatureVector: number[];
  globalOrientationBins: HogBinItem[];
  cellDescriptors: HogCellDescriptor[];
  colorProfile: {
    redRatio: number;
    blueRatio: number;
    yellowRatio: number;
    whiteRatio: number;
    darkRatio: number;
    meanBrightness: number;
    edgeDensity: number;
    centerRedRatio: number;
    centerYellowRatio: number;
    centerWhiteRatio: number;
    centerDarkRatio: number;
    topHorizRatio: number;
    centerHorizRatio: number;
    bottomHorizRatio: number;
    upperLeftDigitDark: number;
  };
  top3Predictions: SvmPredictionItem[];
  bestPrediction: SvmPredictionItem;
  inferenceTimeMs: number;
}

export interface ConfusionMatrixMetrics {
  totalSamples: number;
  correctSamples: number;
  akurasi_persen: number;
  precision_macro: number;
  recall_macro: number;
  f1_score_macro: number;
  perClass: Array<{
    index: number;
    tp: number;
    fp: number;
    fn: number;
    precision: number;
    recall: number;
    f1: number;
    support: number;
  }>;
}
