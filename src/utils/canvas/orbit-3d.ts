export interface OrbitState {
  yaw: number;
  pitch: number;
  zoom: number;
  paused: boolean;
}

export interface OrbitOptions {
  initialYaw?: number;
  initialPitch?: number;
  initialZoom?: number;
  minPitch?: number;
  maxPitch?: number;
  minZoom?: number;
  maxZoom?: number;
  autoRotateSpeed?: number;
  onUpdate: (state: OrbitState) => void;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  depth: number;
  scale: number;
}

type ContentVisibilityEvent = Event & { skipped?: boolean };

export function projectPoint3D(
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  width: number,
  height: number,
  scaleFactor: number,
  fov = 3.4,
): ProjectedPoint {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const rx = x * cy - z * sy;
  const rz = x * sy + z * cy;
  const ry = y * cp - rz * sp;
  const fz = y * sp + rz * cp;

  const persp = fov / (fov + fz + 2.2);
  return {
    x: width * 0.5 + rx * scaleFactor * persp,
    y: height * 0.52 - ry * scaleFactor * persp,
    depth: fz,
    scale: persp,
  };
}

export function createOrbitController(
  canvas: HTMLCanvasElement,
  options: OrbitOptions,
): {
  state: OrbitState;
  setPaused: (paused: boolean) => void;
  reset: () => void;
  destroy: () => void;
} {
  const defaults = {
    yaw: options.initialYaw ?? -0.68,
    pitch: options.initialPitch ?? 0.52,
    zoom: options.initialZoom ?? 1.0,
    minPitch: options.minPitch ?? 0.12,
    maxPitch: options.maxPitch ?? 1.28,
    minZoom: options.minZoom ?? 0.72,
    maxZoom: options.maxZoom ?? 1.55,
    autoRotateSpeed: options.autoRotateSpeed ?? 0.0028,
  };

  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state: OrbitState = {
    yaw: defaults.yaw,
    pitch: defaults.pitch,
    zoom: defaults.zoom,
    paused: mq.matches,
  };

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let velYaw = 0;
  let velPitch = 0;
  let rafId = 0;
  let destroyed = false;
  let isVisible = true;
  let isSkipped = false;
  let isDocumentVisible =
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden';

  const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));
  const canAnimate = () => !destroyed && isVisible && !isSkipped && isDocumentVisible;

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const renderOnce = () => {
    if (!destroyed) {
      options.onUpdate(state);
    }
  };

  const tick = () => {
    if (!canAnimate()) {
      rafId = 0;
      return;
    }
    let moved = false;

    if (!dragging) {
      if (Math.abs(velYaw) > 0.0001 || Math.abs(velPitch) > 0.0001) {
        state.yaw += velYaw;
        state.pitch = clamp(state.pitch + velPitch, defaults.minPitch, defaults.maxPitch);
        velYaw *= 0.9;
        velPitch *= 0.9;
        moved = true;
      } else if (!state.paused && defaults.autoRotateSpeed !== 0) {
        state.yaw += defaults.autoRotateSpeed;
        moved = true;
      }
    }

    if (moved) {
      renderOnce();
    }

    if (!state.paused || Math.abs(velYaw) > 0.0001 || Math.abs(velPitch) > 0.0001 || dragging) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  };

  const ensureLoop = () => {
    if (!rafId && canAnimate()) {
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    velYaw = 0;
    velPitch = 0;
    canvas.setPointerCapture(event.pointerId);
    ensureLoop();
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!dragging) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    const dYaw = dx * 0.0085;
    const dPitch = dy * 0.007;
    state.yaw += dYaw;
    state.pitch = clamp(state.pitch + dPitch, defaults.minPitch, defaults.maxPitch);
    velYaw = dYaw * 0.45;
    velPitch = dPitch * 0.45;
    renderOnce();
  };

  const onPointerUp = (event: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    let handled = true;
    if (event.key === 'ArrowLeft') {
      state.yaw -= 0.14;
    } else if (event.key === 'ArrowRight') {
      state.yaw += 0.14;
    } else if (event.key === 'ArrowUp') {
      state.pitch = clamp(state.pitch + 0.1, defaults.minPitch, defaults.maxPitch);
    } else if (event.key === 'ArrowDown') {
      state.pitch = clamp(state.pitch - 0.1, defaults.minPitch, defaults.maxPitch);
    } else if (event.key === '+' || event.key === '=') {
      state.zoom = clamp(state.zoom + 0.1, defaults.minZoom, defaults.maxZoom);
    } else if (event.key === '-' || event.key === '_') {
      state.zoom = clamp(state.zoom - 0.1, defaults.minZoom, defaults.maxZoom);
    } else if (event.key === 'r' || event.key === 'R') {
      state.yaw = defaults.yaw;
      state.pitch = defaults.pitch;
      state.zoom = defaults.zoom;
    } else if (event.key === ' ') {
      state.paused = !state.paused;
      if (!state.paused) ensureLoop();
    } else {
      handled = false;
    }

    if (handled) {
      event.preventDefault();
      renderOnce();
    }
  };

  const onReducedMotionChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      state.paused = true;
      stopLoop();
    }
    renderOnce();
  };

  const onVisibilityChange = () => {
    isDocumentVisible = document.visibilityState !== 'hidden';
    if (canAnimate() && !state.paused) {
      ensureLoop();
    } else if (!isDocumentVisible) {
      stopLoop();
    }
  };

  const onContentVisibilityChange = (event: Event) => {
    const cvEvent = event as ContentVisibilityEvent;
    isSkipped = Boolean(cvEvent.skipped);
    if (isSkipped) {
      stopLoop();
    } else {
      renderOnce();
      if (canAnimate() && !state.paused) {
        ensureLoop();
      }
    }
  };

  let intersectionObserver: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        isVisible = entry.isIntersecting;
        if (canAnimate() && !state.paused) {
          ensureLoop();
        } else if (!isVisible) {
          stopLoop();
        }
      },
      { threshold: 0 },
    );
    intersectionObserver.observe(canvas);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('contentvisibilityautostatechange', onContentVisibilityChange);
  mq.addEventListener('change', onReducedMotionChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  renderOnce();
  if (!state.paused) {
    ensureLoop();
  }

  return {
    state,
    setPaused(paused: boolean) {
      state.paused = paused;
      renderOnce();
      if (paused) {
        stopLoop();
      } else {
        ensureLoop();
      }
    },
    reset() {
      state.yaw = defaults.yaw;
      state.pitch = defaults.pitch;
      state.zoom = defaults.zoom;
      velYaw = 0;
      velPitch = 0;
      renderOnce();
    },
    destroy() {
      destroyed = true;
      stopLoop();
      intersectionObserver?.disconnect();
      intersectionObserver = null;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('contentvisibilityautostatechange', onContentVisibilityChange);
      mq.removeEventListener('change', onReducedMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
