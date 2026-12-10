/**
 * Curated sample metadata and client-side inference execution guardrails
 * for the view-only CIE LAB Colorization Lab.
 */

export const MODEL_INPUT_SIZE = 256;
export const INFERENCE_COOLDOWN_MS = 400;

export type ColorizationModelId = 'pix2pix-mobilenetv2' | 'baseline-cnn';

export interface ColorizationModelSpec {
  id: ColorizationModelId;
  label: string;
  shortLabel: string;
  architecture: string;
  modelUrl: string;
  approxSizeLabel: string;
  paperRef: string;
}

export const COLORIZATION_MODELS: Record<ColorizationModelId, ColorizationModelSpec> = {
  'pix2pix-mobilenetv2': {
    id: 'pix2pix-mobilenetv2',
    label: 'Pix2Pix + MobileNetV2 (LAB)',
    shortLabel: 'Pix2Pix MobileNetV2',
    architecture: '5-stage U-Net generator with pretrained MobileNetV2 encoder (L -> a, b)',
    modelUrl: '/models/colorization/pix2pix-mobilenetv2/model.json',
    approxSizeLabel: '5.7 MB UINT8',
    paperRef: 'Section 3.2.3, Fig. 3',
  },
  'baseline-cnn': {
    id: 'baseline-cnn',
    label: 'Baseline Custom CNN (LAB)',
    shortLabel: 'Baseline CNN',
    architecture: '231,682-parameter encoder-decoder CNN trained with MSE loss (L -> a, b)',
    modelUrl: '/models/colorization/baseline-cnn/model.json',
    approxSizeLabel: '251 KB UINT8',
    paperRef: 'Section 3.2.1, Fig. 1',
  },
};

export interface CuratedSample {
  id: string;
  label: string;
  scene: string;
  src: string;
  alt: string;
  license: string;
}

export const CURATED_SAMPLES: readonly CuratedSample[] = [
  {
    id: 'sample-meadow',
    label: 'Open meadow',
    scene: 'Field & horizon',
    src: '/assets/colorization-samples/sample-meadow.jpg',
    alt: 'Held-out green meadow with hay bales under blue sky used as grayscale input and ground truth',
    license: 'CC0 1.0 (KoalaAI/StockImages-CC0)',
  },
  {
    id: 'sample-mountain',
    label: 'Red-rock valley',
    scene: 'Cliffs, trees & sky',
    src: '/assets/colorization-samples/sample-mountain.jpg',
    alt: 'Held-out red-rock mountain valley photograph under blue sky used as grayscale input and ground truth',
    license: 'CC0 1.0 (KoalaAI/StockImages-CC0)',
  },
  {
    id: 'sample-coast',
    label: 'Mountain river',
    scene: 'Gorge & conifers',
    src: '/assets/colorization-samples/sample-coast.jpg',
    alt: 'Held-out rocky mountain river and pine forest photograph used as grayscale input and ground truth',
    license: 'CC0 1.0 (KoalaAI/StockImages-CC0)',
  },
  {
    id: 'sample-forest',
    label: 'Woodland road',
    scene: 'Autumn forest',
    src: '/assets/colorization-samples/sample-forest.jpg',
    alt: 'Held-out autumn woodland road photograph used as grayscale input and ground truth',
    license: 'CC0 1.0 (KoalaAI/StockImages-CC0)',
  },
  {
    id: 'sample-lake',
    label: 'Twilight shoreline',
    scene: 'Water & sky',
    src: '/assets/colorization-samples/sample-lake.jpg',
    alt: 'Held-out twilight river shoreline and blue sky photograph used as grayscale input and ground truth',
    license: 'CC0 1.0 (KoalaAI/StockImages-CC0)',
  },
  {
    id: 'sample-waterfall',
    label: 'Forest creek',
    scene: 'Stream & stone',
    src: '/assets/colorization-samples/sample-waterfall.jpg',
    alt: 'Held-out wooded limestone creek photograph used as grayscale input and ground truth',
    license: 'CC0 1.0 (KoalaAI/StockImages-CC0)',
  },
] as const;

const ALLOWED_SAMPLE_URLS = new Set<string>(CURATED_SAMPLES.map((sample) => sample.src));

/**
 * Loads a strictly allowlisted same-origin curated sample image and draws it
 * onto a detached 256x256 canvas to obtain raw ground-truth RGBA bytes.
 */
export async function loadCuratedSampleRgba(
  sampleUrl: string,
): Promise<Uint8ClampedArray<ArrayBuffer>> {
  if (!ALLOWED_SAMPLE_URLS.has(sampleUrl)) {
    throw new Error('Selected sample is outside the allowlisted test bench.');
  }

  const response = await fetch(sampleUrl, {
    credentials: 'same-origin',
    cache: 'force-cache',
  });
  if (!response.ok) {
    throw new Error(`Could not load curated sample (HTTP ${response.status}).`);
  }

  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);

  try {
    const canvas = document.createElement('canvas');
    canvas.width = MODEL_INPUT_SIZE;
    canvas.height = MODEL_INPUT_SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('2D canvas context unavailable.');
    }

    // Center-crop to square and render at the paper's 256x256 resolution
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = Math.floor((bitmap.width - side) / 2);
    const sy = Math.floor((bitmap.height - side) / 2);
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE);
    return ctx.getImageData(0, 0, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE).data;
  } finally {
    bitmap.close();
  }
}
