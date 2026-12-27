interface TexturePair {
  color: WebGLTexture;
  depth: WebGLTexture;
}

const VERTEX_SHADER = `#version 300 es
precision highp float;
const vec2 POS[4] = vec2[4](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0,  1.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uColorMap;
uniform sampler2D uDepthMap;
uniform vec2 uMouse;
uniform vec2 uMouseRaw;
uniform float uStrength;
uniform float uHover;
out vec4 outColor;

void main() {
  // Subtle Lusion-style zoom-in to hide edge clamping during parallax shift
  vec2 zoomedUv = (vUv - 0.5) / (1.0 + uHover * 0.045) + 0.5;
  float depth = texture(uDepthMap, zoomedUv).r;
  vec2 offset = uMouse * (depth - 0.36) * uStrength;
  vec2 displacedUv = clamp(zoomedUv + offset, 0.002, 0.998);

  // Subtle chromatic micro-dispersion on near foreground silhouettes
  float disp = length(uMouse) * 0.0022 * depth * uHover;
  float r = texture(uColorMap, clamp(displacedUv + vec2(disp, 0.0), 0.002, 0.998)).r;
  float g = texture(uColorMap, displacedUv).g;
  float b = texture(uColorMap, clamp(displacedUv - vec2(disp, 0.0), 0.002, 0.998)).b;

  // Soft studio rim specular sheen tracking the cursor
  float dist = distance(vUv, uMouseRaw);
  float sheen = pow(max(0.0, 1.0 - dist * 1.15), 2.8) * 0.08 * uHover * (0.35 + 0.65 * depth);
  vec3 color = vec3(r, g, b) + vec3(0.45, 0.65, 1.0) * sheen;

  outColor = vec4(color, 1.0);
}
`;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function uploadTexture(gl: WebGL2RenderingContext, img: HTMLImageElement): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  return tex;
}

class SharedDepthRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private cache = new Map<string, Promise<TexturePair | null>>();
  private activeHost: HTMLElement | null = null;
  private activePair: TexturePair | null = null;
  private activeStrength = 0.028;
  private attachToken = 0;

  private targetX = 0;
  private targetY = 0;
  private curX = 0;
  private curY = 0;
  private rawX = 0.5;
  private rawY = 0.5;
  private hoverTarget = 0;
  private hoverCur = 0;
  private rafId = 0;

  private uColorMap: WebGLUniformLocation | null = null;
  private uDepthMap: WebGLUniformLocation | null = null;
  private uMouse: WebGLUniformLocation | null = null;
  private uMouseRaw: WebGLUniformLocation | null = null;
  private uStrength: WebGLUniformLocation | null = null;
  private uHover: WebGLUniformLocation | null = null;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.stopLoop();
      this.attachToken += 1;
      if (this.activeHost) {
        this.activeHost.dataset.active = 'false';
      }
      this.activeHost = null;
      this.activePair = null;
      this.cache.clear();
      this.program = null;
      this.vao = null;
      this.gl = null;
    });
  }

  private ensureContext(): boolean {
    if (this.gl && !this.gl.isContextLost() && this.program) return true;
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl || gl.isContextLost()) return false;

    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!vs || !fs) return false;

    gl.shaderSource(vs, VERTEX_SHADER);
    gl.compileShader(vs);
    gl.shaderSource(fs, FRAGMENT_SHADER);
    gl.compileShader(fs);

    if (
      !gl.getShaderParameter(vs, gl.COMPILE_STATUS) ||
      !gl.getShaderParameter(fs, gl.COMPILE_STATUS)
    ) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return false;
    }

    const program = gl.createProgram();
    if (!program) return false;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return false;
    }

    this.gl = gl;
    this.program = program;
    this.vao = gl.createVertexArray();
    this.uColorMap = gl.getUniformLocation(program, 'uColorMap');
    this.uDepthMap = gl.getUniformLocation(program, 'uDepthMap');
    this.uMouse = gl.getUniformLocation(program, 'uMouse');
    this.uMouseRaw = gl.getUniformLocation(program, 'uMouseRaw');
    this.uStrength = gl.getUniformLocation(program, 'uStrength');
    this.uHover = gl.getUniformLocation(program, 'uHover');
    return true;
  }

  private syncCanvasSize(host: HTMLElement): void {
    if (!this.gl || this.gl.isContextLost()) return;
    const rect = host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(2, Math.round(rect.width * dpr));
    const height = Math.max(2, Math.round(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, width, height);
  }

  private loadPair(colorSrc: string, depthSrc: string): Promise<TexturePair | null> {
    const key = `${colorSrc}|${depthSrc}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const promise = Promise.all([loadImage(colorSrc), loadImage(depthSrc)])
      .then(([colorImg, depthImg]) => {
        if (!this.gl || this.gl.isContextLost()) {
          this.cache.delete(key);
          return null;
        }
        const color = uploadTexture(this.gl, colorImg);
        const depth = uploadTexture(this.gl, depthImg);
        if (!color || !depth) {
          this.cache.delete(key);
          return null;
        }
        return { color, depth };
      })
      .catch(() => {
        this.cache.delete(key);
        return null;
      });

    this.cache.set(key, promise);
    return promise;
  }

  private stopLoop(): void {
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private drawCurrentFrame(): void {
    const gl = this.gl;
    if (!gl || gl.isContextLost() || !this.program || !this.activePair || !this.activeHost) return;

    this.syncCanvasSize(this.activeHost);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.activePair.color);
    gl.uniform1i(this.uColorMap, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.activePair.depth);
    gl.uniform1i(this.uDepthMap, 1);

    gl.uniform2f(this.uMouse, this.curX, this.curY);
    gl.uniform2f(this.uMouseRaw, this.rawX, this.rawY);
    gl.uniform1f(this.uStrength, this.activeStrength);
    gl.uniform1f(this.uHover, this.hoverCur);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindVertexArray(null);
  }

  public async attach(
    host: HTMLElement,
    colorSrc: string,
    depthSrc: string,
    strength: number,
  ): Promise<void> {
    if (!this.ensureContext() || !this.gl) return;

    const isSwitchingHost = this.activeHost !== host;
    const token = ++this.attachToken;

    if (this.activeHost && this.activeHost !== host) {
      this.activeHost.dataset.active = 'false';
    }

    this.stopLoop();
    this.activeHost = host;
    this.activePair = null;
    this.activeStrength = strength;
    this.hoverTarget = 1;

    if (isSwitchingHost) {
      this.curX = 0;
      this.curY = 0;
      this.hoverCur = 0;
      host.dataset.active = 'false';
    }

    this.syncCanvasSize(host);
    if (this.canvas.parentElement !== host) {
      host.replaceChildren(this.canvas);
    }

    const pair = await this.loadPair(colorSrc, depthSrc);
    if (!pair || token !== this.attachToken || this.activeHost !== host || this.hoverTarget === 0) {
      return;
    }

    this.activePair = pair;
    // Render the new plate's first frame before fading the canvas in to avoid stale-card flashes.
    this.drawCurrentFrame();
    host.dataset.active = 'true';
    this.startLoop();
  }

  public setPointer(normX: number, normY: number): void {
    this.rawX = normX;
    this.rawY = normY;
    this.targetX = (normX - 0.5) * 2.0;
    this.targetY = (normY - 0.5) * 2.0;
    if (this.activePair) {
      this.startLoop();
    }
  }

  public forceDeactivate(): void {
    this.stopLoop();
    this.attachToken += 1;
    this.targetX = 0;
    this.targetY = 0;
    this.curX = 0;
    this.curY = 0;
    this.hoverTarget = 0;
    this.hoverCur = 0;
    if (this.activeHost) {
      this.activeHost.dataset.active = 'false';
    }
    this.activeHost = null;
    this.activePair = null;
  }

  public detach(host: HTMLElement): void {
    if (this.activeHost !== host) return;
    this.targetX = 0;
    this.targetY = 0;
    this.hoverTarget = 0;

    if (!this.activePair) {
      this.attachToken += 1;
      host.dataset.active = 'false';
      this.activeHost = null;
      this.stopLoop();
      return;
    }

    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId || !this.activePair) return;
    this.rafId = window.requestAnimationFrame(this.render);
  }

  private render = (): void => {
    this.rafId = 0;
    if (
      !this.gl ||
      this.gl.isContextLost() ||
      !this.program ||
      !this.activePair ||
      !this.activeHost
    ) {
      return;
    }

    this.curX += (this.targetX - this.curX) * 0.14;
    this.curY += (this.targetY - this.curY) * 0.14;
    this.hoverCur += (this.hoverTarget - this.hoverCur) * 0.14;

    this.drawCurrentFrame();

    const settled =
      Math.abs(this.targetX - this.curX) < 0.002 &&
      Math.abs(this.targetY - this.curY) < 0.002 &&
      Math.abs(this.hoverTarget - this.hoverCur) < 0.005;

    if (!settled) {
      this.rafId = window.requestAnimationFrame(this.render);
    } else if (this.hoverTarget === 0 && this.activeHost) {
      this.activeHost.dataset.active = 'false';
      this.activeHost = null;
      this.activePair = null;
    }
  };
}

let sharedRenderer: SharedDepthRenderer | null = null;
let globalGuardsBound = false;

export function initDepthGalleryPlates(): void {
  if (window.matchMedia('(pointer: coarse)').matches) return;

  const plates = Array.from(document.querySelectorAll<HTMLElement>('[data-depth-plate]'));
  if (plates.length === 0) return;

  const reducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!sharedRenderer) {
    sharedRenderer = new SharedDepthRenderer();
  }
  const renderer = sharedRenderer;

  if (!globalGuardsBound) {
    globalGuardsBound = true;
    reducedMotionMq.addEventListener('change', (event) => {
      if (event.matches) {
        renderer.forceDeactivate();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        renderer.forceDeactivate();
      }
    });
  }

  for (const plate of plates) {
    if (plate.dataset.depthBound === 'true') continue;
    plate.dataset.depthBound = 'true';

    const host = plate.querySelector<HTMLElement>('[data-depth-canvas-host]');
    const colorSrc = plate.dataset.colorSrc;
    const depthSrc = plate.dataset.depthSrc;
    const strength = Number.parseFloat(plate.dataset.depthStrength ?? '0.028') || 0.028;
    if (!host || !colorSrc || !depthSrc) continue;

    plate.addEventListener('pointerenter', (event) => {
      if (reducedMotionMq.matches) return;
      const rect = plate.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        renderer.setPointer(
          Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
          Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
        );
      }
      void renderer.attach(host, colorSrc, depthSrc, strength);
    });

    plate.addEventListener(
      'pointermove',
      (event) => {
        if (reducedMotionMq.matches) return;
        const rect = plate.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        renderer.setPointer(
          Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
          Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
        );
      },
      { passive: true },
    );

    plate.addEventListener('pointerleave', () => {
      renderer.detach(host);
    });
  }
}
