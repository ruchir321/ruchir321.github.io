/**
 * Deterministic sRGB <-> CIE XYZ (D65) <-> CIE L*a*b* conversions.
 * Matches lab_utils.py in ruchir321/image-colorization-lab identically so
 * browser inference uses the exact color-space normalization used in training.
 */

const REF_X = 0.95047;
const REF_Y = 1.0;
const REF_Z = 1.08883;

const LAB_EPS = 216 / 24389; // 0.008856451679...
const LAB_KAPPA = 24389 / 27; // 903.296296296...

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  const clamped = c <= 0 ? 0 : c >= 1 ? 1 : c;
  return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

function labForwardF(t: number): number {
  return t > LAB_EPS ? Math.cbrt(t) : (LAB_KAPPA * t + 16) / 116;
}

function labInverseF(t: number): number {
  const t3 = t * t * t;
  return t3 > LAB_EPS ? t3 : (116 * t - 16) / LAB_KAPPA;
}

export interface LabExtractionResult {
  /** Raw CIE L* channel in [0, 100], length = width * height */
  lRaw: Float32Array;
  /** Model input L channel normalized to [-1, 1], length = width * height */
  lNorm: Float32Array;
  /** Grayscale RGBA buffer reconstructed from L with a=0, b=0 */
  grayscaleRgba: Uint8ClampedArray<ArrayBuffer>;
}

export interface LabChannelsResult extends LabExtractionResult {
  /** Ground-truth CIE (a*, b*) channels normalized to [-1, 1], interleaved length = 2 * width * height */
  abNorm: Float32Array;
}

/**
 * Extracts full CIE L*a*b* channels from an RGBA pixel buffer (256x256x4),
 * returning raw L* in [0, 100], normalized L in [-1, 1], interleaved normalized
 * (a*, b*) in [-1, 1], and an exact L-only grayscale RGBA preview.
 */
export function extractLabChannels(rgba: Uint8ClampedArray): LabChannelsResult {
  const pixelCount = rgba.length >>> 2;
  const lRaw = new Float32Array(pixelCount);
  const lNorm = new Float32Array(pixelCount);
  const abNorm = new Float32Array(pixelCount << 1);
  const grayscaleRgba = new Uint8ClampedArray(rgba.length);

  for (let i = 0; i < pixelCount; i += 1) {
    const idx = i << 2;
    const r = srgbToLinear(rgba[idx] / 255);
    const g = srgbToLinear(rgba[idx + 1] / 255);
    const b = srgbToLinear(rgba[idx + 2] / 255);

    const x = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b;
    const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
    const z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b;

    const fx = labForwardF(x / REF_X);
    const fy = labForwardF(y / REF_Y);
    const fz = labForwardF(z / REF_Z);

    const l = 116 * fy - 16;
    const a = 500 * (fx - fy);
    const bVal = 200 * (fy - fz);

    lRaw[i] = l;
    lNorm[i] = l / 50 - 1;

    const abIdx = i << 1;
    abNorm[abIdx] = Math.max(-1, Math.min(1, a / 128));
    abNorm[abIdx + 1] = Math.max(-1, Math.min(1, bVal / 128));

    // Neutral gray with a=0, b=0 maps directly back to Y = REF_Y * labInverseF(fy)
    const grayLin = labInverseF(fy);
    const grayByte = Math.round(linearToSrgb(grayLin) * 255);
    grayscaleRgba[idx] = grayByte;
    grayscaleRgba[idx + 1] = grayByte;
    grayscaleRgba[idx + 2] = grayByte;
    grayscaleRgba[idx + 3] = 255;
  }

  return { lRaw, lNorm, abNorm, grayscaleRgba };
}

/**
 * Extracts CIE LAB L* channel from an RGBA pixel buffer (256x256x4) and builds
 * both the normalized [-1, 1] model input and an exact L-only grayscale RGBA preview.
 */
export function extractLabLightness(rgba: Uint8ClampedArray): LabExtractionResult {
  const { lRaw, lNorm, grayscaleRgba } = extractLabChannels(rgba);
  return { lRaw, lNorm, grayscaleRgba };
}

/**
 * Combines raw CIE L* in [0, 100] with predicted normalized (a, b) in [-1, 1]
 * (interleaved length = 2 * pixelCount) and converts back to sRGB RGBA bytes.
 */
export function recombineLabToRgba(
  lRaw: Float32Array,
  abNorm: Float32Array,
): Uint8ClampedArray<ArrayBuffer> {
  const pixelCount = lRaw.length;
  const out = new Uint8ClampedArray(pixelCount << 2);

  for (let i = 0; i < pixelCount; i += 1) {
    const l = lRaw[i];
    const abIdx = i << 1;
    const a = abNorm[abIdx] * 128;
    const b = abNorm[abIdx + 1] * 128;

    const fy = (l + 16) / 116;
    const fx = a / 500 + fy;
    const fz = fy - b / 200;

    const x = REF_X * labInverseF(fx);
    const y = REF_Y * labInverseF(fy);
    const z = REF_Z * labInverseF(fz);

    const rLin = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
    const gLin = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
    const bLin = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;

    const idx = i << 2;
    out[idx] = Math.round(linearToSrgb(rLin) * 255);
    out[idx + 1] = Math.round(linearToSrgb(gLin) * 255);
    out[idx + 2] = Math.round(linearToSrgb(bLin) * 255);
    out[idx + 3] = 255;
  }

  return out;
}

export interface ColorizationMetrics {
  /** Normalized RGB MSE in [0, 1] matching paper Table 1 scale */
  mse: number;
  /** Peak Signal-to-Noise Ratio in dB (10 * log10(1 / MSE)) */
  psnrDb: number;
  /** Mean chromatic spread |R-G|+|G-B| to verify non-grayscale output */
  meanChroma: number;
}

/**
 * Computes normalized [0, 1] RGB Mean Squared Error and PSNR (dB) between
 * a ground-truth RGBA buffer and a predicted colorized RGBA buffer.
 */
export function computeImageMetrics(
  groundTruthRgba: Uint8ClampedArray<ArrayBuffer>,
  predictedRgba: Uint8ClampedArray<ArrayBuffer>,
): ColorizationMetrics {
  const pixelCount = Math.min(groundTruthRgba.length, predictedRgba.length) >>> 2;
  let sumSq = 0;
  let chromaSum = 0;

  for (let i = 0; i < pixelCount; i += 1) {
    const idx = i << 2;
    const dr = (groundTruthRgba[idx] - predictedRgba[idx]) / 255;
    const dg = (groundTruthRgba[idx + 1] - predictedRgba[idx + 1]) / 255;
    const db = (groundTruthRgba[idx + 2] - predictedRgba[idx + 2]) / 255;
    sumSq += dr * dr + dg * dg + db * db;

    const pr = predictedRgba[idx];
    const pg = predictedRgba[idx + 1];
    const pb = predictedRgba[idx + 2];
    chromaSum += (Math.abs(pr - pg) + Math.abs(pg - pb) + Math.abs(pr - pb)) / 3;
  }

  const mse = pixelCount > 0 ? sumSq / (pixelCount * 3) : 0;
  const psnrDb = mse > 1e-12 ? 10 * Math.log10(1 / mse) : 99.99;
  const meanChroma = pixelCount > 0 ? chromaSum / pixelCount : 0;

  return { mse, psnrDb, meanChroma };
}
