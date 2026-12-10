/**
 * Lazy-loaded TensorFlow.js inference engine for client-side CIE LAB colorization.
 * Dynamically imports TF.js ONLY when invoked on /projects/image-colorization-gan/
 * so the site homepage and all other routes pay zero JS overhead.
 */

import {
  COLORIZATION_MODELS,
  INFERENCE_COOLDOWN_MS,
  MODEL_INPUT_SIZE,
  type ColorizationModelId,
} from './guardrails';
import {
  computeImageMetrics,
  extractLabChannels,
  recombineLabToRgba,
  type ColorizationMetrics,
} from './lab';

type TfCoreModule = typeof import('@tensorflow/tfjs-core');
type TfConverterModule = typeof import('@tensorflow/tfjs-converter');
type GraphModel = import('@tensorflow/tfjs-converter').GraphModel;

interface LoadedRuntime {
  tf: TfCoreModule;
  converter: TfConverterModule;
  backend: 'webgl' | 'cpu';
}

export interface InferenceResult {
  modelId: ColorizationModelId;
  backend: 'webgl' | 'cpu';
  inferenceMs: number;
  grayscaleRgba: Uint8ClampedArray<ArrayBuffer>;
  predictedRgba: Uint8ClampedArray<ArrayBuffer>;
  groundTruthRgba: Uint8ClampedArray<ArrayBuffer>;
  lRaw: Float32Array;
  gtAbNorm: Float32Array;
  predAbNorm: Float32Array;
  metrics: ColorizationMetrics;
}

let runtimePromise: Promise<LoadedRuntime> | null = null;
const modelCache = new Map<ColorizationModelId, Promise<GraphModel>>();
let inFlight = false;
let lastRunFinishedAt = 0;

async function ensureRuntime(): Promise<LoadedRuntime> {
  if (runtimePromise) {
    return runtimePromise;
  }

  runtimePromise = (async () => {
    const [tf, converter] = await Promise.all([
      import('@tensorflow/tfjs-core'),
      import('@tensorflow/tfjs-converter'),
      import('@tensorflow/tfjs-backend-webgl'),
      import('@tensorflow/tfjs-backend-cpu'),
    ]);

    let backend: 'webgl' | 'cpu';
    try {
      const ok = await tf.setBackend('webgl');
      await tf.ready();
      if (ok && tf.getBackend() === 'webgl') {
        backend = 'webgl';
      } else {
        await tf.setBackend('cpu');
        await tf.ready();
        backend = 'cpu';
      }
    } catch {
      await tf.setBackend('cpu');
      await tf.ready();
      backend = 'cpu';
    }

    return { tf, converter, backend };
  })();

  try {
    return await runtimePromise;
  } catch (err) {
    runtimePromise = null;
    throw err;
  }
}

async function ensureModel(
  modelId: ColorizationModelId,
  onProgress?: (fraction: number) => void,
): Promise<{ runtime: LoadedRuntime; model: GraphModel }> {
  const runtime = await ensureRuntime();
  let cached = modelCache.get(modelId);
  if (!cached) {
    const spec = COLORIZATION_MODELS[modelId];
    cached = runtime.converter.loadGraphModel(spec.modelUrl, {
      onProgress: (fraction: number) => {
        onProgress?.(fraction);
      },
    });
    modelCache.set(modelId, cached);
  }

  try {
    const model = await cached;
    return { runtime, model };
  } catch (err) {
    modelCache.delete(modelId);
    throw err;
  }
}

function runForwardPass(tf: TfCoreModule, model: GraphModel, lNorm: Float32Array): Float32Array {
  return tf.tidy(() => {
    const input = tf.tensor4d(lNorm, [1, MODEL_INPUT_SIZE, MODEL_INPUT_SIZE, 1], 'float32');
    const rawOutput = model.predict(input);
    const outTensor = Array.isArray(rawOutput)
      ? rawOutput[0]
      : rawOutput instanceof tf.Tensor
        ? rawOutput
        : Object.values(rawOutput)[0];
    if (!outTensor) {
      throw new Error('Model returned an empty prediction tensor.');
    }
    const clipped = tf.clipByValue(outTensor, -1, 1);
    const data = clipped.dataSync();
    return new Float32Array(data);
  });
}

export async function colorizeSample(
  modelId: ColorizationModelId,
  groundTruthRgba: Uint8ClampedArray<ArrayBuffer>,
  options?: {
    onProgress?: (fraction: number) => void;
    bypassCooldown?: boolean;
  },
): Promise<InferenceResult> {
  if (inFlight) {
    throw new Error('An inference run is already in progress. Wait for it to finish.');
  }

  inFlight = true;
  try {
    const now = performance.now();
    if (
      !options?.bypassCooldown &&
      lastRunFinishedAt > 0 &&
      now - lastRunFinishedAt < INFERENCE_COOLDOWN_MS
    ) {
      const waitMs = Math.ceil(INFERENCE_COOLDOWN_MS - (now - lastRunFinishedAt));
      await new Promise<void>((resolveWait) => {
        window.setTimeout(resolveWait, waitMs);
      });
    }

    const { runtime, model } = await ensureModel(modelId, options?.onProgress);
    const { lRaw, lNorm, abNorm: gtAbNorm, grayscaleRgba } = extractLabChannels(groundTruthRgba);

    let activeBackend: 'webgl' | 'cpu' = runtime.backend;
    let predAbNorm: Float32Array;
    const startMs = performance.now();

    try {
      predAbNorm = runForwardPass(runtime.tf, model, lNorm);
    } catch {
      // Graceful fallback if WebGL context is lost mid-session
      if (activeBackend === 'webgl') {
        await runtime.tf.setBackend('cpu');
        await runtime.tf.ready();
        runtime.backend = 'cpu';
        activeBackend = 'cpu';
        predAbNorm = runForwardPass(runtime.tf, model, lNorm);
      } else {
        throw new Error('Inference failed on CPU backend.');
      }
    }

    const inferenceMs = performance.now() - startMs;
    const predictedRgba = recombineLabToRgba(lRaw, predAbNorm);
    const metrics = computeImageMetrics(groundTruthRgba, predictedRgba);

    return {
      modelId,
      backend: activeBackend,
      inferenceMs,
      grayscaleRgba,
      predictedRgba,
      groundTruthRgba,
      lRaw,
      gtAbNorm,
      predAbNorm,
      metrics,
    };
  } finally {
    lastRunFinishedAt = performance.now();
    inFlight = false;
  }
}

export async function disposeColorizationModels(): Promise<void> {
  const entries = [...modelCache.values()];
  modelCache.clear();
  for (const promise of entries) {
    try {
      const model = await promise;
      model.dispose();
    } catch {
      // Ignore models that failed during load
    }
  }
}
