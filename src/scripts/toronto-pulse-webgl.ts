export type PulseMode = 'all' | 'subway' | 'streetcar' | 'bus';

export interface TorontoPulsePayload {
  roles?: string[];
  modes: Record<PulseMode, number[]>;
  meta: Record<PulseMode, { label: string; stat: string }>;
}

interface Palette {
  bg: [number, number, number];
  surfaceLow: [number, number, number];
  surfaceHigh: [number, number, number];
  wire: [number, number, number];
  peak: [number, number, number];
  corridor: [number, number, number];
  alphaWire: number;
  bgCss: string;
  wireCss: string;
}

const COLS = 56;
const ROWS = 36;

function parseCssColorToRgb01(
  raw: string,
  fallback: [number, number, number],
): [number, number, number] {
  const value = raw.trim();
  if (value.startsWith('#')) {
    const hex = value.slice(1);
    if (hex.length === 3) {
      const r = Number.parseInt(hex[0] + hex[0], 16);
      const g = Number.parseInt(hex[1] + hex[1], 16);
      const b = Number.parseInt(hex[2] + hex[2], 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return [r / 255, g / 255, b / 255];
      }
    } else if (hex.length === 6) {
      const r = Number.parseInt(hex.slice(0, 2), 16);
      const g = Number.parseInt(hex.slice(2, 4), 16);
      const b = Number.parseInt(hex.slice(4, 6), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return [r / 255, g / 255, b / 255];
      }
    }
  }
  const rgbMatch = value.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (rgbMatch) {
    const r = Number.parseFloat(rgbMatch[1]);
    const g = Number.parseFloat(rgbMatch[2]);
    const b = Number.parseFloat(rgbMatch[3]);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [Math.min(1, r / 255), Math.min(1, g / 255), Math.min(1, b / 255)];
    }
  }
  return fallback;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement);
  const isLight = document.documentElement.dataset.theme === 'light';

  const bgCss = styles.getPropertyValue('--bg-canvas').trim();
  const surfaceCss = styles.getPropertyValue('--bg-surface').trim();
  const accentCss = styles.getPropertyValue('--accent-primary').trim();
  const accentDeepCss = styles.getPropertyValue('--accent-deep').trim();
  const cyanCss = styles.getPropertyValue('--viz-series-2').trim();

  const bg = parseCssColorToRgb01(bgCss, isLight ? [0.965, 0.969, 0.984] : [0.035, 0.039, 0.055]);
  const surface = parseCssColorToRgb01(
    surfaceCss,
    isLight ? [0.925, 0.937, 0.965] : [0.071, 0.078, 0.106],
  );
  const accent = parseCssColorToRgb01(
    accentCss,
    isLight ? [0.114, 0.306, 0.847] : [0.431, 0.608, 1.0],
  );
  const accentDeep = parseCssColorToRgb01(
    accentDeepCss,
    isLight ? [0.118, 0.227, 0.541] : [0.576, 0.71, 1.0],
  );
  const corridor = parseCssColorToRgb01(
    cyanCss,
    isLight ? [0.012, 0.412, 0.631] : [0.22, 0.741, 0.973],
  );

  const surfaceLow = mixRgb(bg, surface, 0.75);
  const surfaceHigh = isLight ? mixRgb(accent, accentDeep, 0.25) : mixRgb(accent, bg, 0.22);
  const wire = isLight ? accent : mixRgb(accent, accentDeep, 0.25);
  const peak = isLight ? corridor : mixRgb(corridor, accentDeep, 0.45);
  const wireAlpha = isLight ? 0.28 : 0.34;
  const wireCss = `rgba(${Math.round(wire[0] * 255)}, ${Math.round(wire[1] * 255)}, ${Math.round(wire[2] * 255)}, ${wireAlpha})`;

  return {
    bg,
    surfaceLow,
    surfaceHigh,
    wire,
    peak,
    corridor,
    alphaWire: isLight ? 0.34 : 0.46,
    bgCss:
      bgCss ||
      `rgb(${Math.round(bg[0] * 255)}, ${Math.round(bg[1] * 255)}, ${Math.round(bg[2] * 255)})`,
    wireCss,
  };
}

function sampleField(series: number[], u: number, v: number): number {
  const hourFloat = u * 23.0;
  const dayFloat = v * 6.0;
  const h0 = Math.min(23, Math.max(0, Math.floor(hourFloat)));
  const h1 = Math.min(23, h0 + 1);
  const d0 = Math.min(6, Math.max(0, Math.floor(dayFloat)));
  const d1 = Math.min(6, d0 + 1);
  const tx = hourFloat - h0;
  const ty = dayFloat - d0;

  const s00 = series[d0 * 24 + h0] ?? 0;
  const s10 = series[d0 * 24 + h1] ?? 0;
  const s01 = series[d1 * 24 + h0] ?? 0;
  const s11 = series[d1 * 24 + h1] ?? 0;

  const top = s00 * (1 - tx) + s10 * tx;
  const bot = s01 * (1 - tx) + s11 * tx;
  const dataHeight = top * (1 - ty) + bot * ty;

  // Sculpt Lake Ontario shoreline basin along southern edge (v > 0.78) and Toronto skyline spine (u ~ 0.62)
  const lakeDip = v > 0.78 ? Math.pow((v - 0.78) / 0.22, 1.8) * 0.45 : 0;
  const spineBoost =
    Math.exp(-Math.pow((u - 0.62) / 0.16, 2)) * Math.exp(-Math.pow((v - 0.45) / 0.32, 2)) * 0.32;
  const bloorRidge = Math.exp(-Math.pow((v - 0.38) / 0.08, 2)) * 0.14;
  const yongeSpine = Math.exp(-Math.pow((u - 0.52) / 0.055, 2)) * (1 - v * 0.5) * 0.18;

  return Math.max(-0.22, dataHeight * 0.88 + spineBoost + bloorRidge + yongeSpine - lakeDip);
}

function createPerspective(
  fovRad: number,
  aspect: number,
  near: number,
  far: number,
): Float32Array {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  const out = new Float32Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

function createLookAt(
  eye: [number, number, number],
  center: [number, number, number],
  up: [number, number, number],
): Float32Array {
  let zx = eye[0] - center[0];
  let zy = eye[1] - center[1];
  let zz = eye[2] - center[2];
  const zLen = Math.hypot(zx, zy, zz) || 1;
  zx /= zLen;
  zy /= zLen;
  zz /= zLen;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  const xLen = Math.hypot(xx, xy, xz) || 1;
  xx /= xLen;
  xy /= xLen;
  xz /= xLen;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  const out = new Float32Array(16);
  out[0] = xx;
  out[1] = yx;
  out[2] = zx;
  out[4] = xy;
  out[5] = yy;
  out[6] = zy;
  out[8] = xz;
  out[9] = yz;
  out[10] = zz;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}

function multiplyMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[col * 4 + row] =
        a[row] * b[col * 4] +
        a[4 + row] * b[col * 4 + 1] +
        a[8 + row] * b[col * 4 + 2] +
        a[12 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vsSource: string,
  fsSource: string,
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

const SURFACE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aGrid;
layout(location = 1) in float aElevation;
uniform mat4 uMvp;
uniform float uTime;
uniform vec2 uPointer;
uniform vec2 uPulseOrigin;
uniform float uPulseAge;
out float vElev;
out vec2 vGrid;
out float vRipple;

void main() {
  vec2 centered = (aGrid - 0.5) * vec2(4.8, 3.2);
  float wave = sin(aGrid.x * 9.0 + uTime * 0.95) * cos(aGrid.y * 6.5 - uTime * 0.65) * 0.045;
  float distPtr = length(aGrid - uPointer);
  float ptrLift = exp(-distPtr * distPtr * 22.0) * 0.24;

  float distPulse = length(aGrid - uPulseOrigin);
  float rippleRing = exp(-pow((distPulse - uPulseAge * 0.92) * 9.5, 2.0)) * exp(-uPulseAge * 2.1);
  float ripple = rippleRing * 0.34;

  float y = aElevation * 0.92 + wave + ptrLift + ripple;
  vec3 pos = vec3(centered.x, y, centered.y);
  vElev = clamp((y + 0.18) / 1.15, 0.0, 1.0);
  vGrid = aGrid;
  vRipple = rippleRing + ptrLift * 1.4;
  gl_Position = uMvp * vec4(pos, 1.0);
  gl_PointSize = mix(2.2, 5.2, clamp(vElev + vRipple * 0.6, 0.0, 1.0));
}
`;

const SURFACE_FS = `#version 300 es
precision highp float;
in float vElev;
in vec2 vGrid;
in float vRipple;
uniform vec3 uLowColor;
uniform vec3 uHighColor;
uniform vec3 uPeakColor;
uniform float uAlpha;
uniform int uMode;
out vec4 outColor;

void main() {
  float edgeFade = smoothstep(0.0, 0.14, vGrid.x) * smoothstep(1.0, 0.86, vGrid.x)
                 * smoothstep(0.0, 0.14, vGrid.y) * smoothstep(1.0, 0.86, vGrid.y);
  if (uMode == 2) {
    vec2 pc = gl_PointCoord - 0.5;
    float d = dot(pc, pc);
    if (d > 0.25) discard;
    float glow = smoothstep(0.25, 0.0, d);
    vec3 col = mix(uHighColor, uPeakColor, clamp(vElev * 0.9 + vRipple, 0.0, 1.0));
    outColor = vec4(col, glow * edgeFade * (0.45 + 0.55 * vElev));
    return;
  }

  vec3 base = mix(uLowColor, uHighColor, smoothstep(0.08, 0.82, vElev));
  vec3 lit = mix(base, uPeakColor, clamp(smoothstep(0.65, 1.0, vElev) * 0.72 + vRipple * 0.55, 0.0, 1.0));
  float alpha = uAlpha * edgeFade * (uMode == 1 ? (0.35 + 0.65 * vElev + vRipple * 0.4) : (0.18 + 0.42 * vElev));
  outColor = vec4(lit, clamp(alpha, 0.0, 0.95));
}
`;

export function initTorontoPulseHero(root: HTMLElement, payload: TorontoPulsePayload): void {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-pulse-canvas]');
  if (!canvas) return;

  const modeButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-pulse-mode]'));
  const motionBtn = root.querySelector<HTMLButtonElement>('[data-pulse-motion-toggle]');
  const statEl = root.querySelector<HTMLElement>('[data-pulse-stat]');
  const roleHostEl = root.querySelector<HTMLElement>('[data-kinetic-role]');
  const roleTextEl = root.querySelector<HTMLElement>('[data-kinetic-role-text]');
  const roles = (payload.roles ?? []).filter((title) => title.trim().length > 0);

  const reducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

  let activeMode: PulseMode = 'all';
  let userPaused = reducedMotionMq.matches;
  let cvSkipped = false;
  let ioHidden = false;
  let tabHidden = document.hidden;
  let contextLost = false;
  let rafId = 0;

  let pointerTargetX = 0.62;
  let pointerTargetY = 0.46;
  let pointerX = 0.62;
  let pointerY = 0.46;
  let pulseOriginX = 0.55;
  let pulseOriginY = 0.42;
  let pulseAge = 3.0;
  let elapsed = 0;
  let lastTs = 0;

  const totalVerts = COLS * ROWS;
  const gridCoords = new Float32Array(totalVerts * 2);
  const currentElev = new Float32Array(totalVerts);
  const targetElev = new Float32Array(totalVerts);

  const computeModeHeights = (mode: PulseMode, out: Float32Array) => {
    const series = payload.modes[mode] ?? payload.modes.all;
    let idx = 0;
    for (let r = 0; r < ROWS; r += 1) {
      const v = r / (ROWS - 1);
      for (let c = 0; c < COLS; c += 1) {
        const u = c / (COLS - 1);
        out[idx] = sampleField(series, u, v);
        idx += 1;
      }
    }
  };

  let gIdx = 0;
  for (let r = 0; r < ROWS; r += 1) {
    const v = r / (ROWS - 1);
    for (let c = 0; c < COLS; c += 1) {
      const u = c / (COLS - 1);
      gridCoords[gIdx] = u;
      gridCoords[gIdx + 1] = v;
      gIdx += 2;
    }
  }
  computeModeHeights('all', targetElev);
  currentElev.set(targetElev);

  // Build triangle, wireframe, and transit corridor point indices
  const triIndices: number[] = [];
  const wireIndices: number[] = [];
  const nodeIndices: number[] = [];

  for (let r = 0; r < ROWS - 1; r += 1) {
    for (let c = 0; c < COLS - 1; c += 1) {
      const i0 = r * COLS + c;
      const i1 = i0 + 1;
      const i2 = i0 + COLS;
      const i3 = i2 + 1;
      triIndices.push(i0, i2, i1, i1, i2, i3);
      wireIndices.push(i0, i1, i0, i2);
    }
  }
  for (let r = 0; r < ROWS; r += 2) {
    for (let c = 0; c < COLS; c += 3) {
      nodeIndices.push(r * COLS + c);
    }
  }

  // Try WebGL2 first, fall back cleanly to Canvas 2D projected wireframe if unavailable
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });

  let renderFrame: (dt: number, forceUpload?: boolean) => void;
  let resizeCanvas: () => void;
  let restoreGlResources: (() => boolean) | null = null;

  if (gl) {
    interface GlResources {
      program: WebGLProgram;
      vao: WebGLVertexArrayObject | null;
      elevBuf: WebGLBuffer | null;
      triBuf: WebGLBuffer | null;
      wireBuf: WebGLBuffer | null;
      nodeBuf: WebGLBuffer | null;
      uMvp: WebGLUniformLocation | null;
      uTime: WebGLUniformLocation | null;
      uPointer: WebGLUniformLocation | null;
      uPulseOrigin: WebGLUniformLocation | null;
      uPulseAge: WebGLUniformLocation | null;
      uLowColor: WebGLUniformLocation | null;
      uHighColor: WebGLUniformLocation | null;
      uPeakColor: WebGLUniformLocation | null;
      uAlpha: WebGLUniformLocation | null;
      uMode: WebGLUniformLocation | null;
    }

    let resources: GlResources | null = null;

    const initGlResources = (): boolean => {
      if (gl.isContextLost()) return false;
      const program = createProgram(gl, SURFACE_VS, SURFACE_FS);
      if (!program) return false;

      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const gridBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf);
      gl.bufferData(gl.ARRAY_BUFFER, gridCoords, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      const elevBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, elevBuf);
      gl.bufferData(gl.ARRAY_BUFFER, currentElev, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0);

      const triBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triIndices), gl.STATIC_DRAW);

      const wireBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(wireIndices), gl.STATIC_DRAW);

      const nodeBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, nodeBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(nodeIndices), gl.STATIC_DRAW);

      gl.bindVertexArray(null);

      resources = {
        program,
        vao,
        elevBuf,
        triBuf,
        wireBuf,
        nodeBuf,
        uMvp: gl.getUniformLocation(program, 'uMvp'),
        uTime: gl.getUniformLocation(program, 'uTime'),
        uPointer: gl.getUniformLocation(program, 'uPointer'),
        uPulseOrigin: gl.getUniformLocation(program, 'uPulseOrigin'),
        uPulseAge: gl.getUniformLocation(program, 'uPulseAge'),
        uLowColor: gl.getUniformLocation(program, 'uLowColor'),
        uHighColor: gl.getUniformLocation(program, 'uHighColor'),
        uPeakColor: gl.getUniformLocation(program, 'uPeakColor'),
        uAlpha: gl.getUniformLocation(program, 'uAlpha'),
        uMode: gl.getUniformLocation(program, 'uMode'),
      };
      return true;
    };

    if (!initGlResources()) {
      root.dataset.pulseRenderer = 'error';
      return;
    }
    root.dataset.pulseRenderer = 'webgl2';
    restoreGlResources = initGlResources;

    resizeCanvas = () => {
      if (contextLost || gl.isContextLost()) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };

    renderFrame = (dt: number, forceUpload = false) => {
      if (contextLost || gl.isContextLost() || !resources) return;
      const pal = readPalette();
      if (dt > 0) {
        pointerX += (pointerTargetX - pointerX) * Math.min(1, dt * 5.0);
        pointerY += (pointerTargetY - pointerY) * Math.min(1, dt * 5.0);
        pulseAge = Math.min(6.0, pulseAge + dt);
      }

      let dirtyElev = forceUpload;
      if (dt > 0) {
        const lerpRate = Math.min(1, dt * 6.5);
        for (let i = 0; i < totalVerts; i += 1) {
          const diff = targetElev[i] - currentElev[i];
          if (Math.abs(diff) > 0.0008) {
            currentElev[i] += diff * lerpRate;
            dirtyElev = true;
          }
        }
      }
      if (dirtyElev) {
        gl.bindBuffer(gl.ARRAY_BUFFER, resources.elevBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, currentElev);
      }

      const aspect = canvas.width / Math.max(1, canvas.height);
      const proj = createPerspective((42 * Math.PI) / 180, aspect, 0.1, 30.0);
      const camYaw = (pointerX - 0.5) * 0.42 + Math.sin(elapsed * 0.16) * 0.08;
      const camPitch = 1.68 + (pointerY - 0.5) * 0.28;
      const eye: [number, number, number] = [
        0.55 + Math.sin(camYaw) * 3.85,
        camPitch,
        Math.cos(camYaw) * 3.85,
      ];
      const view = createLookAt(eye, [-0.32, 0.16, 0.05], [0, 1, 0]);
      const mvp = multiplyMat4(proj, view);

      gl.clearColor(pal.bg[0], pal.bg[1], pal.bg[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);

      gl.useProgram(resources.program);
      gl.bindVertexArray(resources.vao);
      gl.uniformMatrix4fv(resources.uMvp, false, mvp);
      gl.uniform1f(resources.uTime, elapsed);
      gl.uniform2f(resources.uPointer, pointerX, pointerY);
      gl.uniform2f(resources.uPulseOrigin, pulseOriginX, pulseOriginY);
      gl.uniform1f(resources.uPulseAge, pulseAge);
      gl.uniform3fv(resources.uLowColor, pal.surfaceLow);
      gl.uniform3fv(resources.uHighColor, pal.surfaceHigh);
      gl.uniform3fv(resources.uPeakColor, pal.peak);

      // 1. Subtle translucent elevation surface
      gl.uniform1i(resources.uMode, 0);
      gl.uniform1f(resources.uAlpha, 0.52);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, resources.triBuf);
      gl.drawElements(gl.TRIANGLES, triIndices.length, gl.UNSIGNED_SHORT, 0);

      // 2. Sculpted wireframe contour mesh
      gl.uniform1i(resources.uMode, 1);
      gl.uniform3fv(resources.uHighColor, pal.wire);
      gl.uniform1f(resources.uAlpha, pal.alphaWire);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, resources.wireBuf);
      gl.drawElements(gl.LINES, wireIndices.length, gl.UNSIGNED_SHORT, 0);

      // 3. Luminous civic pulse nodes along Toronto corridors
      gl.uniform1i(resources.uMode, 2);
      gl.uniform3fv(resources.uHighColor, pal.corridor);
      gl.uniform1f(resources.uAlpha, 0.9);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, resources.nodeBuf);
      gl.drawElements(gl.POINTS, nodeIndices.length, gl.UNSIGNED_SHORT, 0);

      gl.bindVertexArray(null);
    };
  } else {
    // Graceful Canvas 2D projected wireframe fallback reading live CSS tokens
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    root.dataset.pulseRenderer = 'canvas2d';

    resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    renderFrame = (dt: number) => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const pal = readPalette();
      ctx2d.fillStyle = pal.bgCss;
      ctx2d.fillRect(0, 0, w, h);

      if (dt > 0) {
        for (let i = 0; i < totalVerts; i += 1) {
          currentElev[i] += (targetElev[i] - currentElev[i]) * Math.min(1, dt * 6.5);
        }
      }

      ctx2d.strokeStyle = pal.wireCss;
      ctx2d.lineWidth = 1;
      for (let r = 0; r < ROWS; r += 2) {
        ctx2d.beginPath();
        for (let c = 0; c < COLS; c += 1) {
          const u = c / (COLS - 1);
          const v = r / (ROWS - 1);
          const elev = currentElev[r * COLS + c] + Math.sin(u * 8 + elapsed) * 0.04;
          const sx = w * (0.22 + u * 0.82 - (v - 0.5) * 0.22);
          const sy = h * (0.28 + v * 0.56 - elev * 0.26);
          if (c === 0) ctx2d.moveTo(sx, sy);
          else ctx2d.lineTo(sx, sy);
        }
        ctx2d.stroke();
      }
    };
  }

  const shouldAnimate = () => !userPaused && !cvSkipped && !ioHidden && !tabHidden && !contextLost;

  let roleIndex = 0;
  let roleCharCount = roles[0]?.length ?? 0;
  let rolePhase: 'hold' | 'erasing' | 'exiting' | 'entering' | 'typing' | 'paused' = 'hold';
  let roleTimerId = 0;

  const clearRoleTimer = () => {
    if (roleTimerId) {
      window.clearTimeout(roleTimerId);
      roleTimerId = 0;
    }
  };

  const pauseKineticRole = () => {
    clearRoleTimer();
    if (!roleHostEl || !roleTextEl || roles.length === 0) return;
    const fullTitle = roles[roleIndex] ?? roles[0];
    roleCharCount = fullTitle.length;
    roleTextEl.textContent = fullTitle;
    rolePhase = 'paused';
    roleHostEl.dataset.phase = 'paused';
  };

  const scheduleRoleStep = (delayMs: number) => {
    clearRoleTimer();
    if (!shouldAnimate() || roles.length < 2 || !roleHostEl || !roleTextEl) return;
    roleTimerId = window.setTimeout(stepKineticRole, delayMs);
  };

  const stepKineticRole = () => {
    roleTimerId = 0;
    if (!shouldAnimate() || roles.length < 2 || !roleHostEl || !roleTextEl) return;

    const currentTitle = roles[roleIndex] ?? roles[0];
    if (rolePhase === 'hold') {
      rolePhase = 'erasing';
      roleHostEl.dataset.phase = 'erasing';
      roleCharCount = Math.max(0, currentTitle.length - 1);
      roleTextEl.textContent = currentTitle.slice(0, roleCharCount) || '\u00A0';
      scheduleRoleStep(26);
      return;
    }

    if (rolePhase === 'erasing') {
      roleCharCount = Math.max(0, roleCharCount - 1);
      if (roleCharCount > 4) {
        roleTextEl.textContent = currentTitle.slice(0, roleCharCount);
        scheduleRoleStep(26);
      } else {
        rolePhase = 'exiting';
        roleHostEl.dataset.phase = 'exiting';
        scheduleRoleStep(210);
      }
      return;
    }

    if (rolePhase === 'exiting') {
      roleIndex = (roleIndex + 1) % roles.length;
      const nextTitle = roles[roleIndex] ?? roles[0];
      roleCharCount = 1;
      rolePhase = 'entering';
      roleHostEl.dataset.phase = 'entering';
      roleTextEl.textContent = nextTitle.slice(0, 1);
      scheduleRoleStep(55);
      return;
    }

    if (roleCharCount < currentTitle.length) {
      roleCharCount += 1;
      if (rolePhase === 'entering' && roleCharCount >= 4) {
        rolePhase = 'typing';
        roleHostEl.dataset.phase = 'typing';
      }
      roleTextEl.textContent = currentTitle.slice(0, roleCharCount);
      scheduleRoleStep(42);
      return;
    }

    rolePhase = 'hold';
    roleHostEl.dataset.phase = 'hold';
    scheduleRoleStep(3200);
  };

  const startKineticRole = () => {
    if (!shouldAnimate() || roles.length < 2 || !roleHostEl || !roleTextEl) return;
    if (roleTimerId) return;
    const fullTitle = roles[roleIndex] ?? roles[0];
    roleCharCount = fullTitle.length;
    roleTextEl.textContent = fullTitle;
    rolePhase = 'hold';
    roleHostEl.dataset.phase = 'hold';
    scheduleRoleStep(3200);
  };

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    pauseKineticRole();
  };

  const tick = (ts: number) => {
    if (!shouldAnimate()) {
      rafId = 0;
      return;
    }
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    elapsed += dt;
    renderFrame(dt);
    rafId = window.requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (!shouldAnimate()) return;
    startKineticRole();
    if (rafId) return;
    lastTs = 0;
    rafId = window.requestAnimationFrame(tick);
  };

  const renderStaticSnap = () => {
    currentElev.set(targetElev);
    renderFrame(0, true);
  };

  const syncMotionButton = () => {
    if (!motionBtn) return;
    motionBtn.textContent = userPaused ? 'Play motion' : 'Pause motion';
    root.dataset.pulseMotion = userPaused ? 'paused' : 'running';
  };

  const selectMode = (mode: PulseMode) => {
    activeMode = mode;
    computeModeHeights(mode, targetElev);
    for (const btn of modeButtons) {
      const isSelected = btn.dataset.pulseMode === mode;
      btn.setAttribute('aria-pressed', String(isSelected));
    }
    if (statEl && payload.meta[mode]) {
      statEl.textContent = payload.meta[mode].stat;
    }
    if (!shouldAnimate()) {
      renderStaticSnap();
    }
  };

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      const m = btn.dataset.pulseMode as PulseMode | undefined;
      if (m && m in payload.modes) {
        selectMode(m);
      }
    });
  }

  motionBtn?.addEventListener('click', () => {
    userPaused = !userPaused;
    syncMotionButton();
    if (shouldAnimate()) {
      startLoop();
    } else {
      stopLoop();
      renderStaticSnap();
    }
  });

  reducedMotionMq.addEventListener('change', (event) => {
    userPaused = event.matches;
    syncMotionButton();
    if (shouldAnimate()) {
      startLoop();
    } else {
      stopLoop();
      renderStaticSnap();
    }
  });

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextLost = true;
    stopLoop();
  });

  canvas.addEventListener('webglcontextrestored', () => {
    if (restoreGlResources && !restoreGlResources()) {
      root.dataset.pulseRenderer = 'error';
      return;
    }
    contextLost = false;
    resizeCanvas();
    renderFrame(0, true);
    if (shouldAnimate()) {
      startLoop();
    } else {
      pauseKineticRole();
    }
  });

  root.addEventListener(
    'pointermove',
    (event) => {
      // Never animate camera or ripples while motion is paused or reduced-motion is active.
      if (userPaused) return;
      const rect = root.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerTargetX = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      pointerTargetY = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    },
    { passive: true },
  );

  root.addEventListener('pointerdown', (event) => {
    if (userPaused) return;
    if ((event.target as Element | null)?.closest('a, button')) return;
    const rect = root.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pulseOriginX = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    pulseOriginY = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    pulseAge = 0;
  });

  // Pause rendering when offscreen (separate content-visibility and IntersectionObserver flags)
  root.addEventListener('contentvisibilityautostatechange', (event) => {
    cvSkipped = Boolean((event as Event & { skipped?: boolean }).skipped);
    if (shouldAnimate()) startLoop();
    else stopLoop();
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        ioHidden = !entry.isIntersecting;
        if (shouldAnimate()) startLoop();
        else stopLoop();
      },
      { rootMargin: '120px' },
    );
    io.observe(root);
  }

  document.addEventListener('visibilitychange', () => {
    tabHidden = document.hidden;
    if (shouldAnimate()) startLoop();
    else stopLoop();
  });

  const themeObserver = new MutationObserver(() => {
    renderFrame(0);
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  const resizeObserver = new ResizeObserver(() => {
    resizeCanvas();
    renderFrame(0);
  });
  resizeObserver.observe(canvas);

  resizeCanvas();
  syncMotionButton();
  selectMode(activeMode);
  renderFrame(0, true);
  if (shouldAnimate()) {
    startLoop();
  } else {
    pauseKineticRole();
  }
}
