// Programmatic geometric SVG plates for HeroSpecimenDeck, ProjectMotif, and Writing diagrams.
// Render buildHeroPlate(id), buildProjectMotif(id), or buildWriting*() with Astro set:html.
export const heroIds = ['accenture-ml', 'cibc-ds', 'agentic-platform', 'ckan-mcp'] as const;
export const publishedIds = [
  'ckan-mcp-server',
  'agentic-job-search-platform',
  'world-bicycle-day',
  'freight-flow',
  'image-colorization-gan',
  'kidney-paired-donation',
  'betting-against-beta',
  'civic-heartbeat-ttc',
  'hr-analytics-canada-retail',
  'sec-10k-text-analytics',
  'socialbuzz-marketing-capstone',
  'gpt-from-scratch',
  'canada-renewable-energy',
  'google-hackathon-thelook',
] as const;
export const draftIds = [] as const;

export type HeroId = (typeof heroIds)[number];
export type ProjectId = (typeof publishedIds)[number] | (typeof draftIds)[number];
type LegacyHeroId = 'enterprise-ml' | 'agentic-platform' | 'ckan-mcp' | 'browser-labs';
type LegacyProjectId =
  | 'ckan-mcp-server'
  | 'agentic-job-search-platform'
  | 'world-bicycle-day'
  | 'freight-flow'
  | 'image-colorization-gan'
  | 'kidney-paired-donation'
  | 'betting-against-beta'
  | 'hr-analytics-canada-retail'
  | 'sec-10k-text-analytics'
  | 'socialbuzz-marketing-capstone';
type LegacyId = LegacyHeroId | LegacyProjectId;
type Point = readonly [number, number];
type Box = readonly [number, number, number, number];

const legacyHeroIdSet: ReadonlySet<string> = new Set<string>([
  'enterprise-ml',
  'agentic-platform',
  'ckan-mcp',
  'browser-labs',
]);
const projectIdSet: ReadonlySet<string> = new Set<string>([...publishedIds, ...draftIds]);

export function isProjectId(id: string): id is ProjectId {
  return projectIdSet.has(id);
}

const seq = <T>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i));
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const shift = ([x, y]: Point, dx: number, dy: number): Point => [x + dx, y + dy];

const signal = (paint: string, step: number) => `${paint} hp-signal hp-step-${step}`;

function num(n: number) {
  if (!Number.isFinite(n)) throw Error('Non-finite coordinate');
  return +n.toFixed(3);
}

const point = (p: Point): Point => [num(p[0]), num(p[1])];

// Normalize the moving stroke to the length of the existing plot or cursor.
function trace(s: Plate | AstraPlate, points: Point[], paint = 'hp-stroke') {
  s.parts.push(
    `<polyline class="hp-trace ${paint}" points="${points.map(point).join(' ')}" pathLength="100"/>`,
  );
}

function bounds(ps: readonly Point[], pad = 1): Box {
  const xs = ps.map((p) => p[0]);
  const ys = ps.map((p) => p[1]);
  return [
    Math.min(...xs) - pad,
    Math.min(...ys) - pad,
    Math.max(...xs) + pad,
    Math.max(...ys) + pad,
  ];
}

const overlaps = ([l, t, r, b]: Box, [x, y, u, v]: Box) => l <= u && r >= x && t <= v && b >= y;

type Link = { index: number; from: Point; to: Point; r: number };

class Plate {
  parts: string[] = [];
  marks: Box[] = [];
  labels: { text: string; box: Box }[] = [];
  links: Link[] = [];

  shape(tag: string, attrs: string, cls: string) {
    this.parts.push(`<${tag} class="${cls}" ${attrs}/>`);
  }

  path(ps: Point[], cls = 'hp-stroke', closed = false) {
    const pts = ps.map(point);
    if (closed) this.marks.push(bounds(pts));
    else pts.slice(1).forEach((p, i) => this.marks.push(bounds([pts[i]!, p])));
    this.shape(closed ? 'polygon' : 'polyline', `points="${pts.join(' ')}"`, cls);
  }

  line(a: Point, b: Point, cls = 'hp-muted') {
    this.path([a, b], cls);
  }

  poly(ps: Point[], cls = 'hp-paper') {
    this.path(ps, cls, true);
  }

  rect(x: number, y: number, w: number, h: number, cls = 'hp-fill') {
    if (w <= 0 || h <= 0) throw Error('Invalid rectangle');
    this.marks.push(
      bounds([
        [x, y],
        [x + w, y + h],
      ]),
    );
    this.shape('rect', `x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}"`, cls);
  }

  oval([x, y]: Point, r: number, ry: number, cls = 'hp-paper') {
    if (r <= 0 || ry <= 0) throw Error('Invalid radius');
    this.marks.push(
      bounds([
        [x - r, y - ry],
        [x + r, y + ry],
      ]),
    );
    this.shape(
      r === ry ? 'circle' : 'ellipse',
      `cx="${num(x)}" cy="${num(y)}" ` +
        (r === ry ? `r="${num(r)}"` : `rx="${num(r)}" ry="${num(ry)}"`),
      cls,
    );
  }

  dot(p: Point, r = 3, cls = 'hp-fill') {
    this.oval(p, r, r, cls);
  }

  node(p: Point, r: number, cls = 'hp-paper') {
    this.dot(p, r, cls);
  }

  edge(from: Point, to: Point, cls = 'hp-edge') {
    this.links.push({ index: this.parts.length, from, to, r: 0 });
    this.line(from, to, cls);
  }

  // The triangle tip is the terminal point. Stop the shaft inside the triangle.
  arrow(from: Point, to: Point, r = 0, green = false, size = 5) {
    const d = dist(from, to);
    const dx = (to[0] - from[0]) / d;
    const dy = (to[1] - from[1]) / d;
    if (d <= 2 * r + size) throw Error('Insufficient arrow length');
    const start = shift(from, r * dx, r * dy);
    const end = shift(to, -r * dx, -r * dy);
    if (r) this.links.push({ index: this.parts.length, from, to, r });
    this.line(
      start,
      shift(end, -dx * size * 0.75, -dy * size * 0.75),
      green ? 'hp-pos' : 'hp-stroke',
    );
    this.head(end, [dx, dy], green, size);
  }

  head(tip: Point, [dx, dy]: Point, green = false, size = 5) {
    const base = shift(tip, -dx * size, -dy * size);
    this.poly(
      [
        tip,
        shift(base, -dy * size * 0.55, dx * size * 0.55),
        shift(base, dy * size * 0.55, -dx * size * 0.55),
      ],
      green ? 'hp-mint' : 'hp-fill',
    );
  }

  label(x: number, y: number, text: string, size = 9, tone = '') {
    const w = num(text.length * size * 0.61);
    this.labels.push({
      text,
      box: [x - w / 2 - 1, y - size * 0.74, x + w / 2 + 1, y + size * 0.74],
    });
    this.parts.push(
      `<text class="hp-label${tone ? ' ' + tone : ''}" x="${num(x)}" y="${num(y + size * 0.34)}" font-size="${num(size)}" textLength="${w}" lengthAdjust="spacingAndGlyphs">${text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</text>`,
    );
  }
}

const iso =
  (x: number, y: number, sx: number, sy: number) =>
  (u: number, v: number, z = 0): Point => [x + sx * (u - v), y + sy * (u + v) - z];

function shield(s: Plate, x: number, y: number, r: number) {
  const at = (u: number, v: number): Point => [x + r * u, y + r * v];
  const side = seq(13, (i) => {
    const t = i / 12;
    return at(1 - t * t, 0.02 + 1.18 * t);
  });
  s.poly(
    [
      at(0, -1.1),
      at(1, -0.74),
      ...side,
      ...side
        .slice(0, -1)
        .reverse()
        .map(([a, b]): Point => [2 * x - a, b]),
      at(-1, -0.74),
    ],
    'hp-mint',
  );
  s.path([at(-0.48, -0.04), at(-0.12, 0.32), at(0.51, -0.39)], 'hp-check');
}

function network(s: Plate, x: number, y: number, dx = 26, dy = 16) {
  const layers = [3, 4, 2].map((n, j) =>
    seq<Point>(n, (i) => [x + dx * (j - 1), y + dy * (i - (n - 1) / 2)]),
  );
  layers
    .slice(1)
    .forEach((layer, i) => layers[i]!.forEach((a) => layer.forEach((b) => s.edge(a, b))));
  layers.forEach((layer, i) =>
    layer.forEach((p) => s.node(p, 3.6, ['hp-paper', 'hp-fill', 'hp-mint'][i])),
  );
}

function enterprise(s: Plate) {
  s.label(115, 16, 'ACCENTURE / NLP', 10, 'hp-title');
  s.label(345, 16, 'CIBC / CREDIT MODELS', 10, 'hp-title');
  s.line([230, 10], [230, 123], 'hp-rule');
  for (const left of [12, 242]) s.line([left, 29], [left + 206, 29], 'hp-rule');
  for (let i = 2; i >= 0; i--) {
    const p = iso(37, 59 + 10 * i, 21, 10);
    s.poly([p(-1, 0), p(0, -1), p(1, 0), p(0, 1)], i ? 'hp-wash' : 'hp-paper');
    if (!i) for (const u of [-0.28, 0, 0.28]) s.line(p(u, -0.42), p(u, 0.42), 'hp-stroke');
  }
  network(s, 113, 69);
  shield(s, 191, 69, 17);
  for (const x of [63, 150, 288, 370]) s.arrow([x, 69], [x + 14, 69]);
  for (let j = 2; j >= 0; j--) {
    const y = 49 + j * 14;
    const x = 264;
    const r = 18;
    const h = 5;
    const rim = (dy: number) =>
      seq<Point>(33, (i) => [
        x + r * Math.cos((i * Math.PI) / 32),
        y + dy + h * Math.sin((i * Math.PI) / 32),
      ]);
    s.poly([...rim(0), ...rim(12).reverse()], 'hp-wash');
    s.oval([x, y], r, h);
    s.dot([x + 10, y + 10], 1.6, 'hp-mint');
  }
  network(s, 334, 69);
  const baseline = 418;
  s.line([baseline, 40], [baseline, 98]);
  [26, -22, 18, -15, 12, 7, -6].forEach((v, i) =>
    s.rect(baseline + Math.min(0, v), 43 + i * 8, Math.abs(v), 4, v > 0 ? 'hp-fill' : 'hp-mint'),
  );
  const captions: [number, string][] = [
    [37, 'Sources'],
    [113, 'spaCy + BERT'],
    [191, 'Governance'],
    [264, '10+ tables'],
    [334, '250+ inputs'],
    [418, 'SHAP'],
  ];
  captions.forEach(([x, t]) => s.label(x, 114, t));
  s.line([12, 139], [150, 139], 'hp-rule');
  s.line([310, 139], [448, 139], 'hp-rule');
  s.label(230, 139, 'UBC SAUDER / MBAN 3.8', 10, 'hp-accent');
}

function enterpriseMobile(s: Plate) {
  // Top row: ACCENTURE / NLP (viewBox 320x176)
  s.label(160, 12.5, 'ACCENTURE / NLP', 10, 'hp-title');
  for (let i = 2; i >= 0; i--) {
    const p = iso(48, 34 + 7 * i, 18, 7.5);
    s.poly([p(-1, 0), p(0, -1), p(1, 0), p(0, 1)], i ? 'hp-wash' : 'hp-paper');
    if (!i) for (const u of [-0.28, 0, 0.28]) s.line(p(u, -0.42), p(u, 0.42), 'hp-stroke');
  }
  network(s, 160, 41, 24, 10);
  shield(s, 272, 41, 14);
  s.arrow([84, 41], [114, 41]);
  s.arrow([206, 41], [238, 41]);
  const topCaptions: [number, string][] = [
    [48, 'Sources'],
    [160, 'spaCy + BERT'],
    [272, 'Governance'],
  ];
  topCaptions.forEach(([x, t]) => s.label(x, 69, t, 10));

  s.line([12, 80], [308, 80], 'hp-rule');

  // Bottom row: CIBC / CREDIT MODELS
  s.label(160, 90, 'CIBC / CREDIT MODELS', 10, 'hp-title');
  for (let j = 2; j >= 0; j--) {
    const y = 105 + j * 9.5;
    const x = 48;
    const r = 16;
    const h = 4;
    const rim = (dy: number) =>
      seq<Point>(33, (i) => [
        x + r * Math.cos((i * Math.PI) / 32),
        y + dy + h * Math.sin((i * Math.PI) / 32),
      ]);
    s.poly([...rim(0), ...rim(9).reverse()], 'hp-wash');
    s.oval([x, y], r, h);
    s.dot([x + 8.5, y + 7.5], 1.4, 'hp-mint');
  }
  network(s, 160, 118.5, 24, 10);
  const baseline = 272;
  s.line([baseline, 101], [baseline, 136]);
  [22, -18, 15, -12, 10, 6, -5].forEach((v, i) =>
    s.rect(baseline + Math.min(0, v), 102 + i * 5, Math.abs(v), 3, v > 0 ? 'hp-fill' : 'hp-mint'),
  );
  s.arrow([84, 118.5], [114, 118.5]);
  s.arrow([206, 118.5], [238, 118.5]);
  const bottomCaptions: [number, string][] = [
    [48, '10+ tables'],
    [160, '250+ inputs'],
    [272, 'SHAP'],
  ];
  bottomCaptions.forEach(([x, t]) => s.label(x, 147, t, 10));

  s.line([12, 163.5], [86, 163.5], 'hp-rule');
  s.line([234, 163.5], [308, 163.5], 'hp-rule');
  s.label(160, 163.5, 'UBC SAUDER / MBAN 3.8', 10, 'hp-accent');
}

function platform(s: Plate, hero = false) {
  const cx = hero ? 180 : 115;
  const rx = hero ? 108 : 69;
  const ry = hero ? 15 : 10;
  const top = hero ? 27 : 23;
  const gap = hero ? 33 : 24;
  const p = iso(cx, top, rx / 2, ry / 2);
  const right = cx + rx;
  const bottom = top + gap * 3;
  const names = ['Contracts', 'Intake', 'Agents', 'Review'];
  [5, 4, 5, 4].forEach((n, i) => {
    const z = -i * gap;
    const y = top - z;
    const a = p(-1, 1, z);
    const b = p(1, 1, z);
    const c = p(1, -1, z);
    s.poly([a, b, p(1, 1, z - 4), p(-1, 1, z - 4)], 'hp-side');
    s.poly([b, c, p(1, -1, z - 4), p(1, 1, z - 4)], 'hp-fill');
    s.poly([a, p(-1, -1, z), c, b], 'hp-wash');
    for (let k = 0; k < n; k++) {
      const u = (k - (n - 1) / 2) * 0.31;
      const tile = (du: number, dv: number) => p(u + du, -u + dv, z);
      s.poly(
        [tile(-0.19, 0), tile(0, -0.19), tile(0.19, 0), tile(0, 0.19)],
        k === i ? signal('hp-mint', i) : 'hp-paper',
      );
    }
    s.label(hero ? 36 : 23, y, hero ? names[i]! : 'L' + (i + 1), hero ? 9 : 10, 'hp-title');
    s.line([hero ? 65 : 34, y], a, 'hp-rule');
    if (i < 3)
      for (const sign of [-1, 1]) {
        const x = cx + sign * rx * 0.76;
        s.arrow([x, y + ry * 0.24 + 4], [x, y + gap - ry * 0.24], 0, false, 4);
      }
  });
  const edge = hero ? 443 : 305;
  const arc = seq<Point>(65, (i) => {
    const t = (Math.PI * i) / 64;
    return [edge - 15 + 15 * Math.sin(t), (top + bottom) / 2 + ((bottom - top) / 2) * Math.cos(t)];
  });
  s.path([[right, bottom], ...arc, [right + 5, top]], 'hp-pos hp-dash');
  s.head([right, top], [-1, 0], true, 6);
  const x = (right + edge - 12) / 2;
  const y = (top + bottom) / 2;
  s.label(x, y - 19, 'Telegram', hero ? 11 : 9, 'hp-title');
  s.label(x, y, 'Human Gate', hero ? 11 : 9, 'hp-good');
  const half = hero ? 47 : 40;
  for (const d of [-1, 1])
    s.path(
      [
        [x + d * (half - 5), y + 11],
        [x + d * half, y + 11],
        [x + d * half, y + 31],
        [x + d * (half - 5), y + 31],
      ],
      'hp-pos',
    );
  s.label(x, y + 21, 'PROVENANCE', hero ? 10 : 9, 'hp-good');
}

function city(s: Plate, hero = false) {
  const cx = hero ? 230 : 157;
  const cy = hero ? 94 : 76;
  const rx = hero ? 134 : 76;
  const ry = hero ? 43 : 30;
  const p = iso(cx, cy, rx / 10, ry / 10);
  const a = p(-5, 5);
  const b = p(5, 5);
  const c = p(5, -5);
  s.poly([a, b, c, shift(c, 0, 5), shift(b, 0, 5), shift(a, 0, 5)], 'hp-side');
  s.poly([a, p(-5, -5), c, b], 'hp-wash');
  for (let i = -4; i <= 4; i++) {
    s.line(p(i, -5), p(i, 5), 'hp-grid');
    s.line(p(-5, i), p(5, i), 'hp-grid');
  }
  s.path([p(-2, 5), p(-2, 3), p(3, 3), p(3, -3), p(5, -3)], 'hp-pos hp-heavy');
  const blocks: Point[] = [
    [-4, -2],
    [-3, -3],
    [-2, -4],
    [-1, -3],
    [0, -4],
    [1, -3],
    [-3, 0],
    [-2, -1],
    [1, -1],
    [2, 0],
    [2, 1],
    [-3, 2],
  ];
  blocks.forEach(([u, v], i) => {
    const h = (hero ? 1.4 : 1) * [13, 20, 15, 27, 17, 24, 19, 13, 22, 12, 9, 10][i]!;
    const q = (du: number, dv: number, z = 0) => p(u + 0.43 * du, v + 0.43 * dv, z);
    s.poly([q(-1, 1), q(1, 1), q(1, 1, h), q(-1, 1, h)], 'hp-paper');
    s.poly([q(1, 1), q(1, -1), q(1, -1, h), q(1, 1, h)], 'hp-side');
    s.poly([q(-1, 1, h), q(-1, -1, h), q(1, -1, h), q(1, 1, h)]);
    for (let z = 3; z < h - 1; z += 4) s.line(q(-0.7, 1, z), q(0.65, 1, z), 'hp-grid');
  });
  const [x, y] = p(1, 1);
  const k = hero ? 1.34 : 1;
  const tower = (u: number, z: number): Point => [x + u * k, y - z * k];
  s.oval([x, y], 11 * k, 3 * k, 'hp-side');
  s.poly([tower(-7, 0), tower(-2, 30), tower(-2, 45), tower(2, 45), tower(2, 30), tower(7, 0)]);
  s.poly([tower(0, 0), tower(1, 40), tower(5, 0)], 'hp-fill');
  s.line(tower(0, 43), tower(0, 68), 'hp-stroke hp-heavy');
  s.oval(tower(0, 44), 9 * k, 3 * k);
  s.oval(tower(0, 48), 5 * k, 1.6 * k, 'hp-fill');
  s.dot(tower(0, 68), 1.5, 'hp-pulse-ring');
  shield(s, cx - rx * 0.67, cy, 12 * k);
  // Leaders stay in the empty wedges above and below the grid.
  const leader = (text: string, lx: number, ly: number, tip: Point, sign: number) => {
    const size = hero ? 11 : 8.5;
    s.label(lx, ly, text, size, 'hp-title');
    const start: Point = [lx + sign * (text.length * size * 0.305 + 6), ly];
    const elbow: Point = [tip[0] - sign * 14, ly];
    s.line(start, elbow, 'hp-stroke hp-dash');
    s.arrow(elbow, tip);
  };
  leader('CKAN API', hero ? 48 : 40, hero ? 36 : 30, shift(a, rx * 0.29, -ry * 0.29), 1);
  leader('8 tools', hero ? 407 : 279, hero ? 34 : 30, shift(c, -rx * 0.28, -ry * 0.28), -1);
  leader(
    'BM25 + SSRF',
    hero ? 407 : 273,
    hero ? 133 : 104,
    shift(c, -rx * 0.26, ry * 0.26 + 5),
    -1,
  );
}

// Snapshots from src/data/labs/{freight,bicycle,analytics}-verified.ts. TEU in thousands from Jan 2017.
const teu: readonly number[] = [
  451.2, 466.2, 500.6, 499.5, 551.2, 539.7, 549.2, 540.4, 563.5, 541.8, 563.8, 516.1, 510.7, 490.7,
  558, 523.8, 583.6, 563, 582.9, 546.3, 597.6, 582.8, 569.7, 550, 586.9, 485.9, 558.4, 584.5, 594.7,
  577.5, 603.9, 633.1, 589.8, 575.3, 556.5, 552.1, 521.6, 491.9, 486.9, 557.4, 512.9, 519.6, 571.3,
  568.1, 585.4, 681.8, 608.2, 614.7, 606.4, 517.4, 635.5, 582.4, 681.3, 570, 584.6, 621.6, 576.5,
  641, 520.5, 555.6, 516.3, 488, 619.8, 618.8, 624.6, 608.3, 571.9, 662.3, 605.5, 600, 531.2, 465.2,
  488, 439.1, 456.9, 510.8, 542.2, 525, 419.4, 477.6, 526.7, 508.8, 508.7, 512, 480.5, 497.7, 545.3,
  524.4, 576.9, 529, 542.9, 531.4, 529.2,
] as const;

const seasonal = [
  -25.39, -68.12, -3.56, 3.18, 30.73, 1.82, 0.81, 24.19, 23.11, 35.05, -4.23, -17.6,
] as const;

const trips = [
  665000, 830000, 1500000, 1920000, 2440000, 2900000, 3575000, 4600000, 5700000, 6900000, 7800000,
  8463497, 9299749, 10136001,
] as const;

const forecastRange = [
  [7981526, 8945467],
  [8618139, 9981359],
  [9301203, 10970799],
] as const;

const turnover = [
  4.3449, 4.3257, 4.6423, 4.6775, 5.4931, 5.1999, 5.1436, 7.0711, 5.3368, 4.8743, 4.9577, 5.3323,
  4.7361, 4.4733, 5.0483, 5.3074, 5.9938, 5.8083, 5.6782, 7.4706, 5.4016, 4.6274,
] as const;

const scores = [74965, 71168, 69339, 68738, 66676] as const;

function freight(s: Plate, hero = false) {
  const x = hero ? 167 : 117;
  const w = hero ? 126 : 185;
  const y = hero ? 51 : 35;
  const h = hero ? 53 : 54;
  const lo = Math.min(...teu);
  const hi = Math.max(...teu);
  const series = teu.map<Point>((n, i) => [
    x + (i * w) / (teu.length - 1),
    y + ((hi - n) * h) / (hi - lo),
  ]);
  s.poly([[x, y + h], ...series, [x + w, y + h]], 'hp-area');
  s.path(series);
  trace(s, series);
  const peak = series[teu.indexOf(hi)]!;
  const strike = series[teu.indexOf(lo)]!;
  s.line(peak, shift(peak, 0, -6));
  s.line(strike, shift(strike, 0, 6));
  s.dot(peak, 3);
  s.dot(strike, 3, 'hp-mint');
  s.label(x + w / 2, y - 16, hero ? 'Oct 2020 · 681.8k' : 'Oct 2020 · 681.8k TEU', 9);
  s.label(
    x + w / 2,
    y + h + 16,
    hero ? 'Jul 2023 · BC strike' : 'Jul 2023 · BC strike · 419.4k',
    9,
    'hp-good',
  );
  if (hero) return;
  s.label(58, 18, 'SEASONAL', 9, 'hp-title');
  s.label(75, 33, '+35.1k', 8);
  s.label(36, 106, '-68.1k', 8);
  seasonal.forEach((v, i) =>
    s.rect(
      17 + i * 7,
      59 - Math.max(0, v * 0.49),
      4.5,
      Math.abs(v * 0.49),
      v > 0 ? 'hp-fill' : 'hp-gray',
    ),
  );
  s.line([14, 59], [101, 59]);
  s.line([107, 14], [107, 110], 'hp-rule');
}

function mountains(s: Plate, x: number, y: number, w: number, h: number) {
  const p = (u: number, v: number): Point => [x + w * u, y + h * v];
  // Intersect the two halves at the same summit and shoreline coordinates.
  for (const side of [-1, 1]) {
    const at = (u: number, v: number) => p(0.5 + side * u * 0.5, v);
    const paint = (name: string) => 'hp-' + name + (side < 0 ? ' hp-mono' : '');
    s.poly([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], paint('sky'));
    if (side > 0) s.dot(at(0.67, 0.22), h * 0.105, 'hp-sun');
    else
      for (let j = 1; j < 7; j++)
        for (let i = 1; i < 18; i++) s.dot(at(i / 18, j * 0.055), 0.44, 'hp-gray');
    const ridge = seq<Point>(45, (i) => {
      const t = i / 44;
      return at(
        t,
        0.165 +
          0.56 * t +
          0.025 * Math.sin(i * 1.4) * Math.sin(Math.PI * t) -
          0.29 * Math.exp(-Math.pow((t - 0.84) / 0.14, 2)),
      );
    });
    s.poly([...ridge, at(1, 0.72), at(0, 0.72)], paint('rock'));
    s.poly(
      [at(0, 0.165), at(0.34, 0.36), at(0.2, 0.32), at(0.16, 0.38), at(0.08, 0.29), at(0, 0.34)],
      'hp-snow',
    );
    s.poly([at(0, 0.64), at(1, 0.64), at(1, 1), at(0, 1)], paint('lake'));
    s.poly([at(0, 0.94), at(0.4, 0.64), at(0, 0.64)], paint('reflection'));
    s.poly([at(0.28, 0.73), at(1, 0.52), at(1, 0.86)], paint('pine'));
    for (let i = 0; i < 12; i++) {
      const t = 0.43 + i * 0.047;
      const b = 0.74 - 0.21 * t;
      s.poly(
        [at(t - 0.04, b), at(t, b - 0.06 - 0.09 * Math.abs(Math.sin(i * 4))), at(t + 0.04, b)],
        paint('pine'),
      );
    }
    for (let i = 0; i < 6; i++) {
      const t = 0.06 + ((i * 0.31) % 0.6);
      const v = 0.8 + i * 0.032;
      s.line(at(t, v), at(t + 0.13, v), 'hp-ripple');
    }
  }
  s.line(p(0.5, 0), p(0.5, 1), 'hp-split');
  trace(s, [p(0.5, 0), p(0.5, 1)]);
  const arc = seq<Point>(49, (i) =>
    p(0.14 + (0.72 * i) / 48, -0.09 - 0.15 * Math.sin((Math.PI * i) / 48)),
  );
  s.path(arc, 'hp-stroke hp-dash');
  for (let i = 0; i <= 4; i++) {
    const [u, v] = arc[i * 12]!;
    s.rect(u - 2, v - 2, 4, 4, 'hp-paper');
  }
}

function labs(s: Plate) {
  for (const x of [154, 306]) s.line([x, 12], [x, 144], 'hp-rule');
  mountains(s, 13, 48, 128, 73);
  freight(s, true);
  const signal = (t: number) => 0.34 + 0.66 * Math.pow(Math.sin(3 * Math.PI * t), 4);
  for (let i = 0; i < 51; i++) {
    const t = i / 50;
    const x = 320 + 126 * t;
    const h = 3 + 38 * signal(t) * Math.abs(Math.sin(37 * t) + 0.15 * Math.cos(93 * t));
    s.line([x, 77 - h], [x, 77 + h], i % 4 ? 'hp-edge' : 'hp-pos');
  }
  s.path(
    seq(301, (i) => {
      const t = i / 300;
      const f = (t * 3) % 1;
      const pulse = (a: number, b: number) => Math.exp(-(((f - a) / b) ** 2));
      return [
        320 + 126 * t,
        77 - 5 * Math.sin(t * 32) - 26 * pulse(0.46, 0.04) + 15 * pulse(0.54, 0.045),
      ];
    }),
    'hp-pos hp-heavy',
  );
  ['LAB / WebGL2', 'Freight Flow · TEU', 'Civic Heartbeat'].forEach((t, i) =>
    s.label(77 + 153 * i, 140, t, 10, 'hp-title'),
  );
}

function cycling(s: Plate) {
  // Schematic ward mesh. Adjacent facets share their vertices.
  const grid = seq(6, (j) =>
    seq<Point>(6, (i) => [
      15 + i * 23 + 3 * j + 2 * Math.sin(i * j),
      42 - i * 5 + j * (10 + 2 * Math.cos(i)) + 2 * Math.sin(i + j),
    ]),
  );
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 5; i++) {
      const a = grid[j]!;
      const b = grid[j + 1]!;
      s.poly(
        [a[i]!, a[i + 1]!, b[i + 1]!, b[i]!],
        ['hp-wash', 'hp-side', 'hp-paper', 'hp-fill', 'hp-side'][(3 * i + j) % 5],
      );
    }
  s.label(93, 106, '25 WARDS');
  const at = (i: number, v: number): Point => [166 + 10.5 * i, 94 - v * 5.9e-6];
  const data = trips.map((v, i) => at(i, v));
  s.label(236, 18, '10.14M · 2028', 10, 'hp-good');
  for (const y of [36, 55, 74, 94]) s.line([164, y], [305, y], 'hp-rule');
  s.poly(
    [
      data[10]!,
      ...forecastRange.map((v, i) => at(11 + i, v[1])),
      ...forecastRange.map((v, i) => at(11 + i, v[0])).reverse(),
    ],
    'hp-area',
  );
  s.path(data.slice(0, 11), 'hp-stroke hp-heavy');
  s.path(data.slice(10), 'hp-pos hp-dash hp-heavy');
  s.dot(data[10]!, 3, 'hp-paper');
  s.dot(data[13]!, 3, 'hp-mint');
  s.label(175, 106, '2015');
  s.label(294, 106, '2028');
}

function donation(s: Plate) {
  const donors = seq<Point>(5, (i) => [34, 37 + i * 17]);
  const patients = seq<Point>(5, (i) => [108, 37 + i * 17]);
  s.label(34, 18, 'DONOR');
  s.label(108, 18, 'PATIENT');
  [
    [0, 3],
    [3, 0],
    [2, 0],
    [4, 1],
    [0, 4],
    [1, 3],
    [3, 2],
  ].forEach(([a, b]) => s.edge(donors[a!]!, patients[b!]!, 'hp-muted hp-dash'));
  [1, 0, 4, 3, 2].forEach((j, i) => s.edge(donors[i]!, patients[j]!, 'hp-stroke hp-heavy'));
  donors.forEach((p) => s.node(p, 4.5, 'hp-fill'));
  patients.forEach((p) => s.node(p, 4.5, 'hp-mint'));
  s.arrow([130, 68], [165, 68]);
  const cycle = seq<Point>(3, (i) => [
    234 + 49 * Math.sin((i * 2 * Math.PI) / 3),
    72 - 49 * Math.cos((i * 2 * Math.PI) / 3),
  ]);
  cycle.forEach((p, i) => {
    s.node(p, 9);
    s.arrow(p, cycle[(i + 1) % 3]!, 9, true, 7);
    s.label(p[0] + (i === 2 ? -20 : 20), p[1] - (i === 0 ? 3 : 0), 'ABC'[i]!, 11, 'hp-title');
  });
}

function beta(s: Plate) {
  const at = (t: number, empirical: boolean): Point => [
    31 + 265 * t,
    empirical ? 74 - 27 * t : 92 - 63 * t,
  ];
  s.path(
    [
      [30, 29],
      [30, 94],
      [302, 94],
    ],
    'hp-muted',
  );
  s.line(at(0, false), at(1, false), 'hp-muted hp-dash hp-heavy');
  s.line(at(0, true), at(1, true), 'hp-stroke hp-heavy');
  s.arrow(at(0.055, false), at(0.055, true), 0, true);
  s.label(30, 17, 'E[r]');
  s.line([80, 17], [102, 17], 'hp-muted hp-dash');
  s.label(121, 17, 'CAPM');
  s.line([166, 17], [188, 17], 'hp-stroke hp-heavy');
  s.label(234, 17, 'Empirical SML');
  for (let i = 0; i < 5; i++) {
    const p = at(0.13 + i * 0.19, true);
    s.dot(p, 4, signal('hp-fill', i));
    s.label(p[0], 106, 'Q' + (i + 1));
  }
  s.label(298, 106, 'β', 10);
}

function hr(s: Plate) {
  const data = turnover.map<Point>((v, i) => [15 + i * 8.4, 89 - (v - 4) * 16]);
  s.poly([[15, 91], ...data, [191.4, 91]], 'hp-area');
  s.path(data, 'hp-stroke hp-heavy');
  trace(s, data);
  for (const i of [7, 19]) {
    const p = data[i]!;
    s.dot(p, 3, i === 7 ? 'hp-fill' : 'hp-mint');
    s.label(p[0], 18, turnover[i]!.toFixed(2) + '%');
  }
  s.label(101, 106, '22-MO TURNOVER');
  s.line([211, 55], [303, 55]);
  s.line([257, 17], [257, 91]);
  const cohorts: Point[] = [
    [229, 36],
    [241, 71],
    [276, 42],
    [288, 77],
  ];
  cohorts.forEach((p, i) => s.dot(p, 5, i === 2 ? 'hp-mint' : 'hp-fill'));
  s.label(257, 106, 'r = 0.016');
}

function sec(s: Plate) {
  s.label(58, 18, '10-K ITEM 1');
  [72, 53, 64, 76, 44, 65, 55].forEach((w, i) =>
    s.rect(21, 33 + i * 11, w, 3, i ? 'hp-gray' : 'hp-fill'),
  );
  s.arrow([110, 60], [149, 60]);
  const center: Point = [226, 56];
  const satellites = seq<Point>(5, (i) => [
    226 + 63 * Math.cos((i * 2 * Math.PI) / 5),
    56 + 37 * Math.sin((i * 2 * Math.PI) / 5),
  ]);
  satellites.forEach((p) => s.edge(center, p));
  satellites.forEach((p, i) => s.node(p, 5, i === 1 ? 'hp-mint' : 'hp-fill'));
  s.dot(center, 11, 'hp-pulse-ring');
  s.node(center, 11, 'hp-wash');
  s.label(226, 106, 'SIC 59 · Word2Vec cosine');
}

function social(s: Plate) {
  s.label(65, 18, 'TOP CATEGORIES');
  s.label(261, 18, 'RFM TIERS');
  scores.forEach((score, i) =>
    s.rect(16, 32 + i * 16, (132 * score) / scores[0], 10, signal(i ? 'hp-side' : 'hp-fill', i)),
  );
  s.label(176, 37, '74,965', 9, 'hp-good');
  for (let i = 0; i < 9; i++)
    s.rect(
      222 + 27 * (i % 3),
      31 + 27 * Math.floor(i / 3),
      23,
      23,
      [
        'hp-wash',
        'hp-side',
        'hp-mint',
        'hp-paper',
        'hp-wash',
        'hp-side',
        'hp-paper',
        'hp-paper',
        'hp-wash',
      ][i],
    );
}

const draw: Record<LegacyId, (s: Plate) => void> = {
  'enterprise-ml': enterprise,
  'agentic-platform': (s) => platform(s, true),
  'ckan-mcp': (s) => city(s, true),
  'browser-labs': labs,
  'ckan-mcp-server': city,
  'agentic-job-search-platform': platform,
  'world-bicycle-day': cycling,
  'freight-flow': freight,
  'image-colorization-gan': (s) => {
    mountains(s, 42, 36, 236, 74);
    s.label(24, 74, 'L*', 10);
    s.label(297, 74, 'LAB', 10);
    s.label(48, 22, 'U-Net', 8);
  },
  'kidney-paired-donation': donation,
  'betting-against-beta': beta,
  'hr-analytics-canada-retail': hr,
  'sec-10k-text-analytics': sec,
  'socialbuzz-marketing-capstone': social,
};

function render(id: LegacyId) {
  const hero = legacyHeroIdSet.has(id);
  const [w, h, margin] = hero ? ([460, 156, 5] as const) : ([320, 124, 10] as const);
  const s = new Plate();
  draw[id](s);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="hp-specimen" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${id.replaceAll('-', ' ')}">${s.parts.join('')}</svg>`;
  return { svg, s, w, h, margin };
}

function renderMobileEnterpriseHero() {
  const [w, h, margin] = [320, 176, 5] as const;
  const s = new Plate();
  enterpriseMobile(s);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="hp-specimen" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="enterprise ml">${s.parts.join('')}</svg>`;
  return { svg, s, w, h, margin };
}

// --- GPT-6.3 Astra SVG Plate Generators (12 plates) ---

const astraMove = ([x, y]: Point, dx: number, dy: number): Point => [x + dx, y + dy];
const astraPolar = (center: Point, r: number, angle: number) =>
  astraMove(center, r * Math.cos(angle), r * Math.sin(angle));
const astraXml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

class AstraPlate {
  parts: string[] = [];

  svg(w: number, h: number, description: string) {
    return `<svg xmlns="http://www.w3.org/2000/svg" class="hp-specimen" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${astraXml(description)}">${this.parts.join('')}</svg>`;
  }

  shape(tag: string, cls: string, attrs: string) {
    this.parts.push(`<${tag} class="${cls}" ${attrs}/>`);
  }

  path(points: Point[], cls = 'hp-stroke', closed = false) {
    const pairs = points.map(([x, y]) => [num(x), num(y)]).join(' ');
    this.shape(closed ? 'polygon' : 'polyline', cls, `points="${pairs}"`);
  }

  line(a: Point, b: Point, cls = 'hp-rule') {
    this.path([a, b], cls);
  }

  // All centered marks and their connection ports share the same origin.
  rect([x, y]: Point, w: number, h: number, cls = 'hp-fill') {
    this.shape(
      'rect',
      cls,
      `x="${num(x - w / 2)}" y="${num(y - h / 2)}" width="${num(w)}" height="${num(h)}"`,
    );
  }

  dot([x, y]: Point, r = 3, cls = 'hp-fill') {
    this.shape('circle', cls, `cx="${num(x)}" cy="${num(y)}" r="${num(r)}"`);
  }

  label([x, y]: Point, text: string, size = 10, tone = '') {
    const width = num(text.length * size * 0.61);
    this.parts.push(
      `<text class="hp-label${tone ? ' ' + tone : ''}" x="${num(x)}" y="${num(y + size * 0.34)}" font-size="${size}" textLength="${width}" lengthAdjust="spacingAndGlyphs">${astraXml(text)}</text>`,
    );
  }

  arrow(route: Point[], green = false, size = 5) {
    const tip = route.at(-1)!;
    const [x, y] = route.at(-2)!;
    const d = Math.hypot(tip[0] - x, tip[1] - y);
    if (d <= size) throw Error('Short arrow');
    const dx = (size * (tip[0] - x)) / d,
      dy = (size * (tip[1] - y)) / d;
    const base = astraMove(tip, -dx, -dy);
    this.path(
      [...route.slice(0, -1), astraMove(tip, -dx * 0.75, -dy * 0.75)],
      green ? 'hp-pos' : 'hp-stroke',
    );
    this.path(
      [tip, astraMove(base, -dy * 0.55, dx * 0.55), astraMove(base, dy * 0.55, -dx * 0.55)],
      green ? 'hp-mint' : 'hp-fill',
      true,
    );
  }

  check(p: Point, r: number) {
    this.dot(p, r, 'hp-mint');
    this.path(
      [
        astraMove(p, -r * 0.48, 0),
        astraMove(p, -r * 0.11, r * 0.35),
        astraMove(p, r * 0.5, -r * 0.36),
      ],
      'hp-check',
    );
  }
}

function astraHeadings(s: AstraPlate, columns: [number, number, string][]) {
  for (const [left, right, text] of columns) {
    s.label([(left + right) / 2, 23], text, 12, 'hp-title');
    s.line([left, 43], [right, 43]);
  }
}

export function buildWritingLaneCollapse() {
  const s = new AstraPlate();
  astraHeadings(s, [
    [18, 216, '9 TANGLED LANES'],
    [242, 402, 'AST IMPORT ANALYSIS'],
    [428, 742, '4 DISJOINT LANES'],
  ]);
  const center: Point = [117, 151];
  const nodes = seq(9, (i) => astraPolar(center, 82, -Math.PI / 2 + (i * 2 * Math.PI) / 9));
  const nodeRadius = 13;
  nodes.forEach((a, i) => {
    for (const hop of [2, 3, 4]) {
      const b = nodes[(i + hop) % nodes.length]!;
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      s.line(
        astraPolar(a, nodeRadius, angle),
        astraPolar(b, -nodeRadius, angle),
        hop === 3 ? 'hp-stroke' : 'hp-edge',
      );
    }
  });
  nodes.forEach((p, i) => {
    s.dot(p, nodeRadius, 'hp-paper');
    s.label(p, `0${i + 1}`, 11, 'hp-accent');
  });

  const gate: Point = [322, 151];
  s.rect(gate, 120, 120, 'hp-wash');
  const levels = [1, 2, 4].map((count, level) =>
    seq(count, (i) => astraMove(gate, 96 * ((i + 0.5) / count - 0.5), 32 * (level - 1))),
  );
  levels.slice(1).forEach((level, j) =>
    level.forEach((p, i) => {
      const parent = levels[j]![Math.floor(i / 2)]!;
      const mid = (parent[1] + p[1]) / 2;
      s.path([parent, [parent[0], mid], [p[0], mid], p], 'hp-edge');
    }),
  );
  levels.forEach((level, j) =>
    level.forEach((p) => s.rect(p, 12, 12, j === 2 ? 'hp-paper' : 'hp-fill')),
  );
  const entry = astraMove(gate, -60, 0);
  s.arrow([[center[0] + 101, center[1]], entry]);
  const split = astraMove(gate, 90, 0);
  s.line(astraMove(gate, 60, 0), split, 'hp-stroke');
  const rows = ['L1 Intake', 'L2 Scoring', 'L3 Synthesis', 'L4 Ops'].map((name, i) => ({
    name,
    start: astraMove(split, 0, (i - 1.5) * 46),
  }));
  const queue: Point = [585, 268];
  const bus = astraMove(split, 306, 0);
  s.line(rows[0]!.start, rows.at(-1)!.start, 'hp-stroke');
  s.arrow(
    [
      [bus[0], rows[0]!.start[1]],
      [bus[0], queue[1] - 31],
    ],
    true,
  );
  rows.forEach(({ name, start }) => {
    const file = astraMove(start, 43, 0),
      test = astraMove(start, 248, 0),
      join = astraMove(start, 306, 0);
    s.arrow([start, astraMove(file, -10, 0)]);
    s.rect(file, 20, 24, 'hp-paper');
    for (const dy of [-5, 0, 5])
      s.line(astraMove(file, -5, dy), astraMove(file, dy === 5 ? 1 : 5, dy), 'hp-edge');
    s.label(astraMove(file, 73, 0), name, 12, 'hp-title');
    s.arrow([astraMove(file, 136, 0), astraMove(test, -10, 0)]);
    s.check(test, 10);
    s.line(astraMove(test, 10, 0), join, 'hp-pos');
    s.dot(join, 3, 'hp-mint');
    s.dot(start, 2.5);
  });
  s.rect(queue, 314, 62, 'hp-pos');
  s.label(astraMove(queue, 0, -11), 'MERGE QUEUE', 13, 'hp-mint');
  s.label(astraMove(queue, 0, 11), '129 merges · 21/21 single-lane', 12, 'hp-title');
  for (const [left, right, caption] of [
    [18, 216, '1,163 tracked files'],
    [242, 402, '557 path rules'],
  ] as const) {
    s.line([left, 258], [right, 258]);
    s.label([(left + right) / 2, 280], caption, 11);
  }
  return s.svg(
    760,
    320,
    'AST import analysis separates nine tangled lanes into four disjoint lanes. 129 merges, the final 21 all single-lane.',
  );
}

export function buildWritingAuthorityBoundary() {
  const s = new AstraPlate();
  astraHeadings(s, [
    [18, 412, 'HOST · CONTROL & VERIFY'],
    [448, 742, 'DOCKER · EGRESS-ISOLATED'],
  ]);
  s.line([430, 12], [430, 307], 'hp-muted hp-dash');
  s.label([106, 63], 'ANTIGRAVITY', 11, 'hp-accent');
  s.label([318, 63], 'CLAUDE CODE', 11, 'hp-accent');
  s.label([628, 63], 'CLAUDE CODE', 11, 'hp-accent');
  const cells = ['Lead Conductor', 'Test', 'Review', 'Graders', 'Integrator'].map((name, i) => ({
    name,
    p: [106, 92 + i * 37] as Point,
  }));
  const integrator = cells.at(-1)!.p;
  const main = astraMove(integrator, 0, 54);
  const verify: Point = [318, 159];
  const ops: Point = [318, 92];
  const branches: Point = [502, verify[1]];
  const lanes = seq(4, (i) => astraMove(branches, 126, (i - 1.5) * 42));
  const backX = 734,
    backY = 284;
  const cell = (p: Point, w: number, name: string, cls = 'hp-paper') => {
    s.rect(p, w, 28, cls);
    s.label(p, name, 12, 'hp-title');
  };
  cells.forEach(({ name, p }) => cell(p, 176, name, p === integrator ? 'hp-wash' : 'hp-paper'));
  cell(ops, 148, 'Live Ops');
  cell(verify, 148, 'Host Verify', 'hp-wash');
  s.arrow(
    [
      astraMove(verify, -74, 0),
      [215, verify[1]],
      [215, integrator[1]],
      astraMove(integrator, 88, 0),
    ],
    true,
  );
  s.label([242, 211], 'PASS', 10);
  s.arrow([astraMove(integrator, 0, 14), astraMove(main, 0, -14)], true);
  cell(main, 104, 'main', 'hp-pos');
  s.label(astraMove(main, 93, 0), 'SOLE WRITER', 10);
  s.line([branches[0], lanes[0]![1]], [branches[0], lanes.at(-1)![1]], 'hp-stroke');
  s.arrow([branches, astraMove(verify, 74, 0)]);
  s.label([504, 261], 'PUSH BRANCH', 10, 'hp-accent');
  s.line([branches[0], lanes.at(-1)![1]], [branches[0], 248], 'hp-edge hp-dash');
  const fail = astraMove(verify, 0, 14);
  const returnPort: Point = [backX, backY];
  s.arrow([fail, [fail[0], backY], returnPort]);
  s.line(returnPort, [backX, lanes[0]![1]], 'hp-stroke');
  s.label([590, 302], 'FAILED CHECKS · RETURN TO OWNING LANE', 11, 'hp-accent');
  lanes.forEach((p, i) => {
    const out: Point = [branches[0], p[1]],
      retry: Point = [backX, p[1]];
    s.arrow([astraMove(p, -76, 0), out]);
    s.arrow([retry, astraMove(p, 76, 0)]);
    s.dot(retry, 2.5);
    s.rect(p, 152, 30, 'hp-wash');
    for (const offset of [-57, -51, -45, 45, 51, 57])
      s.line(astraMove(p, offset, -8), astraMove(p, offset, 8), 'hp-edge');
    s.label(p, `Lane ${i + 1}`, 12, 'hp-title');
  });
  return s.svg(
    760,
    320,
    'Four isolated Claude Code builders return branches to Host Verify. Failures go back to their owner. Only the Integrator writes to main.',
  );
}

function astraReleaseIcon(s: AstraPlate, center: Point, i: number) {
  const p = (x: number, y: number) => astraMove(center, x, y);
  switch (i) {
    case 0: {
      const a = p(-11, -17),
        b = p(11, -17),
        root = p(-11, 18);
      s.line(a, root, 'hp-stroke');
      s.path([b, p(11, -6), p(-11, 6)]);
      for (const node of [a, b, root]) s.dot(node, 5, 'hp-paper');
      s.check(p(11, 13), 9);
      break;
    }
    case 1:
      s.path([p(-22, -20), p(-3, -20), p(22, 5), p(5, 22), p(-22, -5)], 'hp-wash', true);
      s.dot(p(-12, -11), 3.5, 'hp-paper');
      for (const d of [0, 5, 10]) s.line(p(-6 + d, -1 + d), p(0 + d, -7 + d), 'hp-stroke');
      break;
    case 2:
      for (const dy of [-15, 0, 15]) {
        s.rect(p(0, dy), 48, 12, 'hp-paper');
        s.dot(p(-16, dy), 2, 'hp-mint');
        for (const dx of [6, 11, 16]) s.line(p(dx, dy - 2), p(dx, dy + 2), 'hp-edge');
      }
      break;
    case 3: {
      const rim = (sign: number) =>
        seq(17, (j) =>
          astraPolar(p(14 * sign, 0), 13, Math.PI * (j / 16 - 0.5) + (sign === 1 ? 0 : Math.PI)),
        );
      s.path([...rim(1), ...rim(-1)], 'hp-wash', true);
      s.dot(p(-14, 0), 9, 'hp-paper');
      s.line(p(6, 0), p(18, 0), 'hp-muted');
      break;
    }
    case 4: {
      const detectors = seq(4, (j) => astraPolar(center, 23, (j * Math.PI) / 2));
      s.dot(center, 23, 'hp-edge');
      detectors.forEach((node) => s.dot(node, 4, 'hp-paper'));
      s.path([p(-15, 1), p(-8, 1), p(-4, -9), p(3, 10), p(7, 1), p(15, 1)], 'hp-pos');
      break;
    }
    case 5: {
      const arc = seq(41, (j) => astraPolar(center, 22, Math.PI * (1.08 - (1.64 * j) / 40)));
      s.arrow([...arc, astraMove(arc.at(-1)!, -10, 4)], true, 7);
      s.rect(center, 15, 15);
    }
  }
}

export function buildWritingReleaseSafeguards() {
  const s = new AstraPlate();
  const stages = [
    ['Merge Gate'],
    ['Immutable Tag'],
    ['Read-Only', 'Live Server'],
    ['0% Staged', 'Flag'],
    ['5-Min', '4-Detector Loop'],
    ['Auto-Rollback', '/ Halt'],
  ];
  const centers = stages.map((_, i): Point => [70 + 124 * i, 66]);
  const notes = [
    ['01  READ-ONLY', 'Detached tag', 'Code edits blocked'],
    ['02  STAGED FLAGS', 'Start at 0%', '5+ runs per step'],
    ['03  HEALTH CHECKS', 'Canary · throughput', 'Outcomes · jobs'],
    ['04  ONE-SHOT', 'Revert once', 'Then halt on failure'],
  ];
  const anchors = notes.map((_, i): Point => [101 + 186 * i, 220]);
  centers.forEach((c, i) => {
    astraReleaseIcon(s, c, i);
    if (i) s.arrow([astraMove(centers[i - 1]!, 41, 0), astraMove(c, -41, 0)]);
    const lines = stages[i]!;
    lines.forEach((t, k) =>
      s.label(astraMove(c, 0, lines.length === 1 ? 56 : 47 + 18 * k), t, 11.5, 'hp-title'),
    );
  });
  s.label([132, 158], 'DAY-0 SAFEGUARDS', 13, 'hp-accent');
  s.line([18, 158], [55, 158]);
  s.line([209, 158], [246, 158]);
  anchors.forEach((p, i) => {
    const from = astraMove(centers[i + 2]!, 0, 85);
    const elbow = 178 + 10 * i;
    s.path([from, [from[0], elbow], [p[0], elbow], p], 'hp-edge');
    s.dot(from, 3, 'hp-paper');
    s.line(astraMove(p, -83, 0), astraMove(p, 83, 0));
    s.dot(p, 3.5, 'hp-mint');
    notes[i]!.forEach((text, j) =>
      s.label(astraMove(p, 0, 22 + j * 22), text, j ? 11 : 12, j ? '' : 'hp-title'),
    );
  });
  return s.svg(
    760,
    320,
    'Merge Gate to Immutable Tag to Read-Only Live Server to 0% Staged Flag to 5-Min 4-Detector Loop to Auto-Rollback / Halt. Four Day-0 safeguards.',
  );
}

// Draw the back layers first so each exposed edge belongs to exactly one plate.
function astraStack(
  s: AstraPlate,
  center: Point,
  w: number,
  h: number,
  count: number,
  gap: number,
) {
  for (let i = count - 1; i >= 0; i--) {
    const c = astraMove(center, 0, gap * (i - (count - 1) / 2));
    const project = (u: number, v: number) => astraMove(c, (w * (u - v)) / 2, (h * (u + v)) / 2);
    s.path(
      [project(-1, -1), project(1, -1), project(1, 1), project(-1, 1)],
      i ? 'hp-wash' : 'hp-paper',
      true,
    );
    if (i === 0) {
      for (const u of [-0.42, 0, 0.42]) s.line(project(u, -0.55), project(u, 0.55), 'hp-stroke');
    } else {
      const light = project(0.7, 1);
      s.dot(light, 1.6, 'hp-mint');
    }
  }
}

function astraNetwork(s: AstraPlate, c: Point, dx: number) {
  const layers = [3, 4, 2].map((n, j) =>
    seq(n, (i) => astraMove(c, (j - 1) * dx, 18 * (i - (n - 1) / 2))),
  );
  layers
    .slice(1)
    .forEach((layer, j) =>
      layers[j]!.forEach((a) => layer.forEach((b) => s.line(a, b, 'hp-edge'))),
    );
  layers.forEach((layer, j) =>
    layer.forEach((p) => s.dot(p, 4.5, signal(['hp-paper', 'hp-fill', 'hp-mint'][j]!, j * 2))),
  );
}

function astraShield(s: AstraPlate, c: Point, r: number) {
  const at = (x: number, y: number) => astraMove(c, r * x, r * y);
  const curve = (side: number) => seq(17, (i) => at(side * (1 - (i / 16) ** 2), (1.2 * i) / 16));
  s.path(
    [at(0, -1.1), at(1, -0.74), ...curve(1), ...curve(-1).reverse().slice(1), at(-1, -0.74)],
    'hp-mint',
    true,
  );
  s.path([at(-0.48, -0.04), at(-0.12, 0.32), at(0.51, -0.39)], 'hp-check');
}

function astraTables(s: AstraPlate, c: Point, r: number) {
  for (let i = 2; i >= 0; i--) {
    const top = astraMove(c, 0, i * 17 - 24);
    const rim = (dy: number) =>
      seq(33, (j) =>
        astraMove(top, r * Math.cos((j * Math.PI) / 32), dy + 6 * Math.sin((j * Math.PI) / 32)),
      );
    s.path([...rim(0), ...rim(15).reverse()], 'hp-wash', true);
    s.shape('ellipse', 'hp-paper', `cx="${num(top[0])}" cy="${num(top[1])}" rx="${num(r)}" ry="6"`);
    s.dot(astraMove(top, r * 0.64, 11), 2, 'hp-mint');
  }
}

function astraTransformGrid(s: AstraPlate, c: Point, step: number) {
  const cells = seq(5, (row) => seq(5, (col) => astraMove(c, (col - 2) * step, (row - 2) * step)));
  cells.forEach((row, i) =>
    row.forEach((p, j) => {
      const cls = i === j ? 'hp-mint' : (i + j * 2) % 3 === 0 ? 'hp-fill' : 'hp-wash';
      s.rect(p, step - 3, step - 3, cls);
    }),
  );
}

function astraShap(s: AstraPlate, c: Point, r: number) {
  s.line(astraMove(c, 0, -33), astraMove(c, 0, 33), 'hp-muted');
  [1, -0.86, 0.74, -0.61, 0.47, 0.32, -0.2].forEach((v, i) => {
    const width = v * r;
    s.rect(
      astraMove(c, width / 2, 9 * (i - 3)),
      Math.abs(width),
      5,
      signal(v > 0 ? 'hp-fill' : 'hp-mint', i),
    );
  });
}

function astraHero(company: 'Accenture' | 'CIBC', width: 320 | 460) {
  const s = new AstraPlate();
  const small = width === 320;
  const ml = company === 'Accenture';
  const caption = ml
    ? 'ACCENTURE · PRODUCTION ML · +60% NLP · ~$3K/MO SAVED'
    : 'CIBC DATA SCIENCE · UBC SAUDER MBAN 3.8';
  const labels = ml
    ? ['10+ Sources', 'spaCy + BERT NLP', 'Governance']
    : ['10+ CIW Tables / 14M', '250+ Features', 'SHAP'];
  const middle: Point = [width / 2, 53];
  const left = astraMove(middle, small ? -103 : -150, 0),
    right = astraMove(middle, small ? 103 : 150, 0);
  const span = small ? 26 : 35;
  if (ml) {
    astraStack(s, left, span + 3, 16, 3, 12);
    astraNetwork(s, middle, span);
    astraShield(s, right, small ? 24 : 28);
  } else {
    astraTables(s, left, span);
    astraTransformGrid(s, middle, small ? 11 : 13);
    astraShap(s, right, span);
  }
  const columns = [left, middle, right];
  columns.forEach((p, i) => {
    if (i) s.arrow([astraMove(columns[i - 1]!, span + 12, 0), astraMove(p, -span - 12, 0)]);
    s.label(
      astraMove(p, 0, 53),
      labels[i]!,
      small ? (i === 0 && !ml ? 8.25 : 9.5) : 11,
      'hp-title',
    );
  });
  s.line([12, 124], [width - 12, 124]);
  s.label([width / 2, 140], caption, small ? 9 : 11, 'hp-accent');
  return s.svg(width, 156, `${caption}. ${labels.join(' to ')}.`);
}

export function buildHeroAccentureMl() {
  return astraHero('Accenture', 460);
}
export function buildHeroAccentureMlMobile() {
  return astraHero('Accenture', 320);
}
export function buildHeroCibcDs() {
  return astraHero('CIBC', 460);
}
export function buildHeroCibcDsMobile() {
  return astraHero('CIBC', 320);
}

// issue-01-ttc.json tracks[mode].norm, quantized to nine steps per track.
// Each group is a day of hourly operational delay counts, Monday first.
const astraPulses = [
  [
    'SUBWAY',
    [
      '120005845432223433323222',
      '210004854333333446323322',
      '220004855423223345322232',
      '220005655323223454332322',
      '210005643222334334422322',
      '210003622223222332222222',
      '220000029233222232222221',
    ],
  ],
  [
    'BUS',
    [
      '211115665554567767744322',
      '211116876665578777754322',
      '211115865665568889744422',
      '211116767676668888754433',
      '311116775565578988754433',
      '211112434455567667655433',
      '211111135443444545434332',
    ],
  ],
  [
    'STREETCAR',
    [
      '444445546765668767575644',
      '433455455556556777655646',
      '443354556564467655655655',
      '434465545565667765655555',
      '544346655765468786767655',
      '544475444567669897787777',
      '454334544665678767675555',
    ],
  ],
] as const;

export function buildMotifCivicHeartbeat() {
  const s = new AstraPlate();
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const x = (hour: number) => 76 + (370 * hour) / 168;
  const cursor = x(2 * 24 + 17.5);
  s.label([77, 13], '189,335 TTC RECORDS', 11, 'hp-title');
  s.line([155, 13], [353, 13]);
  s.label([404, 13], 'WED · 17:00', 10, 'hp-accent');
  seq(8, (i) => x(24 * i)).forEach((tick) => s.line([tick, 27], [tick, 128], 'hp-muted'));
  days.forEach((day, i) => s.label([x(24 * i + 12), 142], day, 10));
  astraPulses.forEach(([name, groups], i) => {
    const y = 44 + i * 33;
    s.label([38, y], name, 10, 'hp-title');
    s.line([x(0), y], [x(168), y]);
    groups.forEach((hours, day) => {
      s.parts.push(`<g class="${signal('hp-day', day)}">`);
      for (const [hour, value] of [...hours].entries()) {
        const amplitude = Number(value) * 1.5;
        const t = x(day * 24 + hour + 0.5);
        if (amplitude)
          s.line([t, y - amplitude], [t, y + amplitude], i === 1 ? 'hp-stroke' : 'hp-edge');
      }
      s.parts.push('</g>');
    });
  });
  const playhead: Point[] = [
    [cursor, 26],
    [cursor, 130],
  ];
  s.path(playhead, 'hp-pos');
  trace(s, playhead, 'hp-pos');
  for (const [y, d] of [
    [24, 1],
    [132, -1],
  ] as const)
    s.path(
      [
        [cursor - 4, y],
        [cursor + 4, y],
        [cursor, y + d * 6],
      ],
      'hp-mint',
      true,
    );
  return s.svg(
    460,
    156,
    '189,335 TTC records. Hourly subway, bus and streetcar delay patterns, scaled per track from Monday to Sunday. Cursor at Wednesday 17:00.',
  );
}

export function buildMotifGptFromScratch() {
  const s = new AstraPlate();
  const bpe: Point = [48, 60],
    blocks: Point = [165, 60],
    mask: Point = [276, 60],
    params: Point = [401, 60];
  const tokens = ['to', 'ken', 's'].map((v, i) => ({ v, p: astraMove(bpe, 0, (i - 1) * 24) }));
  tokens.forEach(({ v, p }, i) => {
    s.rect(p, 38, 19, i === 1 ? 'hp-wash' : 'hp-paper');
    s.label(p, v, 11, 'hp-title');
  });
  astraStack(s, blocks, 35, 14, 6, 10);
  const cells = seq(7, (i) => seq(7, (j) => astraMove(mask, (j - 3) * 10, (i - 3) * 10)));
  cells.forEach((row, i) =>
    row.forEach((p, j) => {
      if (j > i) s.rect(p, 7, 7, 'hp-rule');
      else s.rect(p, 7, 7, j === i ? signal('hp-mint', i) : 'hp-fill');
    }),
  );
  astraNetwork(s, params, 28);
  s.arrow([astraMove(bpe, 28, 0), astraMove(blocks, -46, 0)]);
  s.arrow([astraMove(blocks, 43, 0), astraMove(mask, -42, 0)]);
  s.arrow([astraMove(mask, 44, 0), astraMove(params, -42, 0)]);
  s.line([12, 113], [448, 113]);
  for (const [p, text] of [
    [bpe, 'BPE 30K'],
    [blocks, '6x CAUSAL BLOCKS'],
    [mask, 'T x T'],
    [params, '33.81M PARAMS'],
  ] as const)
    s.label(astraMove(p, 0, 74), text, 10.5, p === params ? 'hp-accent' : 'hp-title');
  return s.svg(
    460,
    156,
    'BPE 30K tokens pass through six causal blocks with a lower-triangular T x T attention mask. 33.81M parameters.',
  );
}

export function buildMotifCanadaRenewable() {
  const s = new AstraPlate();
  const x = (year: number) => 26 + (year - 2015) * 23;
  const split = x(2024);
  const series = [
    { name: 'Solar +170%', change: 1.7, stroke: 'hp-pos', marker: 'hp-mint' },
    { name: 'Wind +56%', change: 0.56, stroke: 'hp-stroke', marker: 'hp-fill' },
    { name: 'Coal -62%', change: -0.62, stroke: 'hp-muted', marker: 'hp-muted' },
  ];
  s.label([91, 15], '109.5 GW RENEWABLE', 13, 'hp-title');
  s.label([split + 48, 15], '2024 FORECAST', 10, 'hp-accent');
  s.line([split, 9], [split, 128], 'hp-muted hp-dash');
  for (const y of [35, 65, 95, 125]) s.line([x(2015), y], [x(2029), y]);
  seq(15, (i) => 2015 + i).forEach((year) => {
    const tick = x(year);
    s.line([tick, 125], [tick, 130], 'hp-muted');
    if ([2015, 2018, 2021, 2024, 2029].includes(year)) s.label([tick, 142], String(year), 10);
  });
  // Only the deltas are given. Interpolate a schematic, without annual observations.
  series.forEach(({ name, change, stroke, marker }) => {
    const points = seq(15, (i) => [x(2015 + i), 94 - 37 * ((1 + change) ** (i / 14) - 1)] as Point);
    s.path(points.slice(0, 10), stroke);
    s.path(points.slice(9), stroke + ' hp-dash');
    const end = points.at(-1)!;
    s.dot(points[9]!, 3, 'hp-paper');
    s.dot(end, 3.5, marker);
    s.label(astraMove(end, 54, 0), name, 11, 'hp-title');
  });
  s.label([400, 142], 'SCHEMATIC', 9);
  return s.svg(
    460,
    156,
    'Canada renewable capacity, 109.5 GW. Illustrative change from 2015 to 2029 with a 2024 forecast split. Wind +56%, Solar +170%, Coal -62%.',
  );
}

export function buildMotifGoogleHackathon() {
  const s = new AstraPlate();
  // Positions are schematic. Five background hubs have no specified city or load.
  const neutral: Point[] = [
    [23, 35],
    [41, 102],
    [93, 65],
    [139, 28],
    [250, 39],
  ];
  const chi: Point = [185, 41],
    mem: Point = [172, 81],
    hou: Point = [142, 119];
  const sav: Point = [241, 98],
    msy: Point = [196, 126];
  const links: [Point, Point][] = [
    [neutral[0]!, neutral[1]!],
    [neutral[0]!, neutral[2]!],
    [neutral[0]!, neutral[3]!],
    [neutral[1]!, neutral[2]!],
    [neutral[1]!, hou],
    [neutral[2]!, neutral[3]!],
    [neutral[2]!, mem],
    [neutral[2]!, hou],
    [neutral[3]!, chi],
    [neutral[4]!, chi],
    [neutral[4]!, sav],
    [chi, mem],
    [mem, hou],
    [msy, sav],
  ];
  links.forEach(([a, b]) => s.line(a, b));
  const routes: [Point, Point][] = [
    [chi, sav],
    [mem, sav],
    [mem, msy],
    [hou, msy],
  ];
  routes.forEach(([a, b]) => {
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    s.arrow([astraPolar(a, 8, angle), astraPolar(b, -9, angle)], true, 6);
  });
  neutral.forEach((p) => s.dot(p, 4.5, 'hp-paper'));
  for (const p of [chi, mem, hou, sav, msy]) {
    const excess = p === chi || p === mem || p === hou;
    s.dot(p, 8, excess ? 'hp-fill' : 'hp-mint');
    s.line(astraMove(p, -3, 0), astraMove(p, 3, 0), 'hp-check');
    if (excess) s.line(astraMove(p, 0, -3), astraMove(p, 0, 3), 'hp-check');
  }
  for (const [p, name, dx, dy] of [
    [chi, 'CHI', 0, -20],
    [mem, 'MEM', -24, 9],
    [hou, 'HOU', -4, 20],
    [sav, 'SAV', 20, 0],
    [msy, 'MSY', 24, 10],
  ] as const)
    s.label(astraMove(p, dx, dy), name, 10, 'hp-title');
  s.line([281, 12], [281, 144]);
  s.label([368, 21], '10 US HUBS', 12, 'hp-title');
  s.label([368, 53], 'CHI/MEM/HOU +35%', 11, 'hp-accent');
  s.arrow(
    [
      [368, 66],
      [368, 80],
    ],
    true,
  );
  s.label([368, 95], 'SAV/MSY -35%', 11, 'hp-title');
  s.rect([368, 130], 148, 27, 'hp-wash');
  s.label([368, 130], 'BQML ARIMA_PLUS', 11, 'hp-title');
  return s.svg(
    460,
    156,
    'Load balancing across ten US distribution hubs. CHI, MEM and HOU at +35% send load to SAV and MSY at -35%. BQML ARIMA_PLUS.',
  );
}

export function buildHomeWritingStrip() {
  const s = new AstraPlate();
  const segments: [number, string][] = [
    [32, '9 LANES'],
    [113, 'AST COLLAPSE'],
    [221, '4 DISJOINT LANES'],
    [372, '46H · 111 EDITS · 129 MERGES'],
  ];
  const positions = segments.map(([x, text], i) => ({
    p: [x, 32] as Point,
    text,
    size: i === 3 ? 9.25 : 10,
  }));
  const half = ({ text, size }: (typeof positions)[number]) => (text.length * size * 0.61) / 2;
  positions.forEach((item, i) => {
    const prev = positions[i - 1];
    if (prev)
      s.arrow(
        [astraMove(prev.p, half(prev) + 5, 0), astraMove(item.p, -half(item) - 5, 0)],
        i === 3,
        4,
      );
    s.label(item.p, item.text, item.size, i === 3 ? 'hp-accent' : 'hp-title');
  });
  for (const y of [10, 54]) {
    s.line([12, y], [448, y]);
    for (const [x] of segments) s.line([x, y - 2], [x, y + 2], 'hp-muted');
  }
  return s.svg(
    460,
    64,
    '9 lanes, AST collapse, 4 disjoint lanes. 46 hours, 111 edits and 129 merges.',
  );
}

export function buildHeroPlate(id: HeroId): string {
  if (id === 'accenture-ml') return buildHeroAccentureMl();
  if (id === 'cibc-ds') return buildHeroCibcDs();
  return render(id).svg;
}

export function buildHeroPlateMobile(id: HeroId): string {
  if (id === 'accenture-ml') return buildHeroAccentureMlMobile();
  if (id === 'cibc-ds') return buildHeroCibcDsMobile();
  return render(id).svg;
}

export function buildProjectMotif(id: ProjectId): string {
  switch (id) {
    case 'civic-heartbeat-ttc':
      return buildMotifCivicHeartbeat();
    case 'gpt-from-scratch':
      return buildMotifGptFromScratch();
    case 'canada-renewable-energy':
      return buildMotifCanadaRenewable();
    case 'google-hackathon-thelook':
      return buildMotifGoogleHackathon();
    default:
      return render(id).svg;
  }
}

export function verifySpecimenGeometry() {
  let edges = 0;
  let arrows = 0;
  let primitives = 0;
  let labels = 0;
  type PlateEntry = {
    id: string;
    renderFn: () => { svg: string; s: Plate; w: number; h: number; margin: number };
    expectedLinks: number;
    networks?: Array<{ x: number; dx: number; yMin: number; yMax: number }>;
  };
  const legacyIds: readonly LegacyId[] = [
    'enterprise-ml',
    'agentic-platform',
    'ckan-mcp',
    'browser-labs',
    'ckan-mcp-server',
    'agentic-job-search-platform',
    'world-bicycle-day',
    'freight-flow',
    'image-colorization-gan',
    'kidney-paired-donation',
    'betting-against-beta',
    'hr-analytics-canada-retail',
    'sec-10k-text-analytics',
    'socialbuzz-marketing-capstone',
  ];
  const entries: PlateEntry[] = [
    ...legacyIds.map((id): PlateEntry => ({
      id,
      renderFn: () => render(id),
      expectedLinks:
        id === 'enterprise-ml'
          ? 40
          : id === 'kidney-paired-donation'
            ? 15
            : id === 'sec-10k-text-analytics'
              ? 5
              : 0,
      networks:
        id === 'enterprise-ml'
          ? [
              { x: 113, dx: 26, yMin: 0, yMax: 156 },
              { x: 334, dx: 26, yMin: 0, yMax: 156 },
            ]
          : undefined,
    })),
    {
      id: 'enterprise-ml-mobile',
      renderFn: () => renderMobileEnterpriseHero(),
      expectedLinks: 40,
      networks: [
        { x: 160, dx: 24, yMin: 0, yMax: 80 },
        { x: 160, dx: 24, yMin: 80, yMax: 176 },
      ],
    },
  ];
  for (const { id, renderFn, expectedLinks, networks } of entries) {
    const { svg, s, w, h, margin } = renderFn();
    const fail = (reason: string) => {
      throw Error(id + ' / ' + reason);
    };
    if (/NaN|Infinity|undefined|#|style\s*=/.test(svg) || svg !== renderFn().svg)
      fail('Invalid or unstable SVG');
    for (const box of [...s.marks, ...s.labels.map((l) => l.box)]) {
      const [l, t, r, b] = box;
      if (!box.every(Number.isFinite) || Math.min(l, t, w - r, h - b) < margin)
        fail('Margin ' + box);
    }
    for (const [i, { text, box }] of s.labels.entries()) {
      const hit = s.marks.find((m) => overlaps(box, m));
      if (hit || s.labels.slice(i + 1).some((l) => overlaps(box, l.box)))
        fail('Label ' + text + ' intersects ' + (hit ?? 'text'));
    }
    const circles = Array.from(
      svg.matchAll(/<circle class="[^"]+" cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g),
      (m) => ({ center: [Number(m[1]), Number(m[2])] as Point, r: Number(m[3]) }),
    );
    if (networks) {
      for (const { x, dx, yMin, yMax } of networks) {
        const centers = (column: number) =>
          circles
            .filter(
              (n) =>
                n.r === 3.6 && n.center[0] === column && n.center[1] >= yMin && n.center[1] <= yMax,
            )
            .map((n) => n.center);
        const layers = [centers(x - dx), centers(x), centers(x + dx)];
        if (layers.map((l) => l.length).join() !== '3,4,2') fail('Invalid network layers');
        layers.slice(1).forEach((layer, i) =>
          layers[i]!.forEach((a) =>
            layer.forEach((b) => {
              if (!s.links.some((e) => dist(e.from, a) < 0.01 && dist(e.to, b) < 0.01))
                fail('Missing neural weight');
            }),
          ),
        );
      }
    }
    if (
      s.links.length !== expectedLinks ||
      new Set(s.links.map((e) => [e.from, e.to].join('/'))).size !== expectedLinks
    )
      fail('Missing or repeated edge');

    // Read back the actual SVG circle centers, shaft endpoints and arrow tips.
    const vertices = (index: number): Point[] => {
      const points = s.parts[index]?.match(/points="([^"]+)"/)?.[1];
      if (!points) throw Error(id + ' missing edge geometry');
      return points.split(' ').map((pair) => {
        const [x, y] = pair.split(',').map(Number);
        return [x!, y!];
      });
    };
    for (const { index, from, to, r } of s.links) {
      const shaft = vertices(index);
      const start = shaft[0]!;
      const end = r ? vertices(index + 1)[0]! : shaft[1]!;
      if (shaft.length !== 2 || !start || !end) fail('Malformed edge');

      const matches = (p: Point, q: Point) =>
        circles.some(
          (n) =>
            dist(n.center, p) < 0.01 && (!r || r === n.r) && Math.abs(dist(q, n.center) - r) < 0.01,
        );
      if (
        !matches(from, start) ||
        !matches(to, end) ||
        Math.abs(dist(from, to) - dist(start, end) - 2 * r) > 0.01
      )
        fail('Disconnected graph');
      if (r) arrows++;
      else edges++;
    }
    primitives += s.parts.length;
    labels += s.labels.length;
  }

  const astraBuilders: [string, () => string][] = [
    ['writing-lane-collapse', buildWritingLaneCollapse],
    ['writing-authority-boundary', buildWritingAuthorityBoundary],
    ['writing-release-safeguards', buildWritingReleaseSafeguards],
    ['hero-accenture-ml', buildHeroAccentureMl],
    ['hero-accenture-ml-mobile', buildHeroAccentureMlMobile],
    ['hero-cibc-ds', buildHeroCibcDs],
    ['hero-cibc-ds-mobile', buildHeroCibcDsMobile],
    ['motif-civic-heartbeat', buildMotifCivicHeartbeat],
    ['motif-gpt-from-scratch', buildMotifGptFromScratch],
    ['motif-canada-renewable', buildMotifCanadaRenewable],
    ['motif-google-hackathon', buildMotifGoogleHackathon],
    ['home-writing-strip', buildHomeWritingStrip],
  ];
  for (const [id, fn] of astraBuilders) {
    const svg = fn();
    if (/NaN|Infinity|undefined|#|style\s*=/.test(svg) || svg !== fn()) {
      throw Error(id + ' / Invalid or unstable SVG');
    }
  }

  return {
    plates: entries.length + astraBuilders.length,
    primitives,
    labels,
    edges,
    arrows,
    disconnected: 0,
    marginViolations: 0,
    labelCollisions: 0,
    nonFinite: 0,
  };
}
