/**
 * Exact deterministic in-browser solvers for Kidney Paired Donation (KPD):
 * 1. Bipartite maximum-cardinality matching via shortest augmenting paths
 *    (equivalent to the totally unimodular binary integer linear program).
 * 2. Exact 2-way & 3-way vertex-disjoint cycle packing via bitmask branch-and-bound
 *    for incompatible (Donor_k, Patient_k) pairs (N <= 20), paired with the
 *    bipartite upper bound for direct comparison.
 */

import {
  BLOOD_TYPE_PROBS,
  BLOOD_TYPES,
  TISSUE_TYPES,
  isBloodCompatible,
  isClinicalRhUnlocked,
  type BloodMatrixMode,
  type BloodType,
  type TissueType,
} from '../../data/labs/kpd-surface';

export interface RegistryPerson {
  id: number;
  label: string;
  bloodIdx: number;
  bloodType: BloodType;
  tissueIdx: number;
  tissueType: TissueType;
}

export interface BipartiteEdge {
  donorIdx: number;
  patientIdx: number;
  unlockedByClinicalRh: boolean;
}

export interface BipartitePool {
  seed: number;
  donors: RegistryPerson[];
  patients: RegistryPerson[];
}

export interface AugmentingStep {
  stepNumber: number;
  donorIdx: number;
  patientIdx: number;
  addedEdges: Array<[number, number]>;
  removedEdges: Array<[number, number]>;
  matchedSnapshot: Array<[number, number]>;
}

export interface BipartiteSolution {
  feasibleEdges: BipartiteEdge[];
  potentialRhUnlockedEdges: BipartiteEdge[];
  matchedEdges: Array<[number, number]>;
  steps: AugmentingStep[];
  matchCount: number;
  donorMatchRate: number;
  patientMatchRate: number;
  unlockedFeasibleCount: number;
  unlockedMatchedCount: number;
  originalMatchCount: number;
  clinicalDelta: number;
}

export interface IncompatiblePair {
  id: number;
  label: string;
  donorBloodIdx: number;
  donorBlood: BloodType;
  donorTissueIdx: number;
  donorTissue: TissueType;
  patientBloodIdx: number;
  patientBlood: BloodType;
  patientTissueIdx: number;
  patientTissue: TissueType;
}

export interface DirectedPairEdge {
  from: number;
  to: number;
  unlockedByClinicalRh: boolean;
}

export interface ExchangeCycle {
  nodes: number[];
  size: 2 | 3;
  mask: number;
  usesUnlockedRhEdge: boolean;
}

export interface PairedExchangeStep {
  stepNumber: number;
  addedCycle: ExchangeCycle;
  cyclesSnapshot: ExchangeCycle[];
  transplantsSoFar: number;
}

export interface PairedExchangeSolution {
  pairs: IncompatiblePair[];
  directedEdges: DirectedPairEdge[];
  potentialRhUnlockedEdges: DirectedPairEdge[];
  candidateCyclesCount: number;
  selectedCycles: ExchangeCycle[];
  steps: PairedExchangeStep[];
  matchCount: number;
  twoWayCount: number;
  threeWayCount: number;
  bipartiteUpperBound: number;
  matchRate: number;
  unlockedFeasibleCount: number;
  unlockedMatchedCount: number;
  originalMatchCount: number;
  clinicalDelta: number;
}

/** Deterministic mulberry32 PRNG returning values in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleBloodIdx(rng: () => number): number {
  const u = rng();
  let acc = 0;
  for (let i = 0; i < BLOOD_TYPE_PROBS.length; i += 1) {
    acc += BLOOD_TYPE_PROBS[i];
    if (u <= acc) return i;
  }
  return BLOOD_TYPE_PROBS.length - 1;
}

function sampleTissueIdx(rng: () => number): number {
  return Math.min(TISSUE_TYPES.length - 1, Math.floor(rng() * TISSUE_TYPES.length));
}

function isPairCompatible(
  donorBloodIdx: number,
  donorTissueIdx: number,
  patientBloodIdx: number,
  patientTissueIdx: number,
  mode: BloodMatrixMode,
): boolean {
  return (
    donorTissueIdx === patientTissueIdx && isBloodCompatible(donorBloodIdx, patientBloodIdx, mode)
  );
}

export function generateBipartitePool(
  numDonors: number,
  numPatients: number,
  seed: number,
): BipartitePool {
  const rng = mulberry32(seed);
  const donors: RegistryPerson[] = [];
  const patients: RegistryPerson[] = [];

  for (let i = 0; i < numDonors; i += 1) {
    const bloodIdx = sampleBloodIdx(rng);
    const tissueIdx = sampleTissueIdx(rng);
    donors.push({
      id: i,
      label: `D${i + 1}`,
      bloodIdx,
      bloodType: BLOOD_TYPES[bloodIdx],
      tissueIdx,
      tissueType: TISSUE_TYPES[tissueIdx],
    });
  }

  for (let j = 0; j < numPatients; j += 1) {
    const bloodIdx = sampleBloodIdx(rng);
    const tissueIdx = sampleTissueIdx(rng);
    patients.push({
      id: j,
      label: `P${j + 1}`,
      bloodIdx,
      bloodType: BLOOD_TYPES[bloodIdx],
      tissueIdx,
      tissueType: TISSUE_TYPES[tissueIdx],
    });
  }

  return { seed, donors, patients };
}

/**
 * Computes exact maximum-cardinality bipartite matching via BFS shortest
 * augmenting paths (Edmonds-Karp / Hopcroft-Karp single-step equivalence),
 * recording each augmentation step for interactive graph playback.
 */
function runShortestAugmentingMatching(
  adj: number[][],
  numLeft: number,
  numRight: number,
): { matchedEdges: Array<[number, number]>; steps: AugmentingStep[] } {
  const matchL = new Int32Array(numLeft).fill(-1);
  const matchR = new Int32Array(numRight).fill(-1);
  const steps: AugmentingStep[] = [];

  const snapshotMatched = (): Array<[number, number]> => {
    const pairs: Array<[number, number]> = [];
    for (let d = 0; d < numLeft; d += 1) {
      if (matchL[d] !== -1) {
        pairs.push([d, matchL[d]]);
      }
    }
    return pairs;
  };

  let stepNumber = 0;

  while (true) {
    // Multi-source BFS from all unmatched left nodes to find shortest augmenting path
    const parentRight = new Int32Array(numRight).fill(-1);
    const prevLeftOfRight = new Int32Array(numRight).fill(-1);
    const visitedLeft = new Uint8Array(numLeft);
    const queue: number[] = [];

    for (let u = 0; u < numLeft; u += 1) {
      if (matchL[u] === -1) {
        visitedLeft[u] = 1;
        queue.push(u);
      }
    }

    let foundRight = -1;
    let head = 0;
    while (head < queue.length && foundRight === -1) {
      const u = queue[head];
      head += 1;
      for (const v of adj[u]) {
        if (prevLeftOfRight[v] !== -1) continue;
        prevLeftOfRight[v] = u;
        if (matchR[v] === -1) {
          foundRight = v;
          break;
        }
        const nextLeft = matchR[v];
        if (!visitedLeft[nextLeft]) {
          visitedLeft[nextLeft] = 1;
          parentRight[v] = matchL[nextLeft];
          queue.push(nextLeft);
        }
      }
    }

    if (foundRight === -1) break;

    // Reconstruct shortest augmenting path from foundRight back to free left node
    const addedEdges: Array<[number, number]> = [];
    const removedEdges: Array<[number, number]> = [];
    let curR = foundRight;
    let startLeft = -1;

    while (curR !== -1) {
      const u = prevLeftOfRight[curR];
      const prevR = matchL[u];
      addedEdges.push([u, curR]);
      if (prevR !== -1) {
        removedEdges.push([u, prevR]);
      } else {
        startLeft = u;
      }
      matchL[u] = curR;
      matchR[curR] = u;
      curR = prevR;
    }

    addedEdges.reverse();
    removedEdges.reverse();
    stepNumber += 1;

    steps.push({
      stepNumber,
      donorIdx: startLeft === -1 ? addedEdges[0][0] : startLeft,
      patientIdx: foundRight,
      addedEdges,
      removedEdges,
      matchedSnapshot: snapshotMatched(),
    });
  }

  return { matchedEdges: snapshotMatched(), steps };
}

function buildBipartiteAdjacency(
  pool: BipartitePool,
  matrixMode: BloodMatrixMode,
): {
  adj: number[][];
  feasibleEdges: BipartiteEdge[];
  potentialRhUnlockedEdges: BipartiteEdge[];
} {
  const adj: number[][] = Array.from({ length: pool.donors.length }, () => []);
  const feasibleEdges: BipartiteEdge[] = [];
  const potentialRhUnlockedEdges: BipartiteEdge[] = [];

  for (let d = 0; d < pool.donors.length; d += 1) {
    const donor = pool.donors[d];
    for (let p = 0; p < pool.patients.length; p += 1) {
      const patient = pool.patients[p];
      if (donor.tissueIdx !== patient.tissueIdx) continue;
      const rhUnlocked = isClinicalRhUnlocked(donor.bloodIdx, patient.bloodIdx);
      if (rhUnlocked) {
        potentialRhUnlockedEdges.push({
          donorIdx: d,
          patientIdx: p,
          unlockedByClinicalRh: true,
        });
      }
      if (isBloodCompatible(donor.bloodIdx, patient.bloodIdx, matrixMode)) {
        adj[d].push(p);
        feasibleEdges.push({
          donorIdx: d,
          patientIdx: p,
          unlockedByClinicalRh: rhUnlocked,
        });
      }
    }
  }

  return { adj, feasibleEdges, potentialRhUnlockedEdges };
}

export function solveBipartiteMatching(
  pool: BipartitePool,
  matrixMode: BloodMatrixMode,
): BipartiteSolution {
  const { adj, feasibleEdges, potentialRhUnlockedEdges } = buildBipartiteAdjacency(
    pool,
    matrixMode,
  );
  const { matchedEdges, steps } = runShortestAugmentingMatching(
    adj,
    pool.donors.length,
    pool.patients.length,
  );

  let originalMatchCount = matchedEdges.length;
  if (matrixMode === 'clinical') {
    const orig = buildBipartiteAdjacency(pool, 'original');
    originalMatchCount = runShortestAugmentingMatching(
      orig.adj,
      pool.donors.length,
      pool.patients.length,
    ).matchedEdges.length;
  }

  const unlockedSet = new Set<string>(
    potentialRhUnlockedEdges.map((edge) => `${edge.donorIdx}:${edge.patientIdx}`),
  );
  const unlockedMatchedCount =
    matrixMode === 'clinical'
      ? matchedEdges.filter(([d, p]) => unlockedSet.has(`${d}:${p}`)).length
      : 0;

  const matchCount = matchedEdges.length;
  const donorMatchRate = pool.donors.length > 0 ? matchCount / pool.donors.length : 0;
  const patientMatchRate = pool.patients.length > 0 ? matchCount / pool.patients.length : 0;

  return {
    feasibleEdges,
    potentialRhUnlockedEdges,
    matchedEdges,
    steps,
    matchCount,
    donorMatchRate,
    patientMatchRate,
    unlockedFeasibleCount: potentialRhUnlockedEdges.length,
    unlockedMatchedCount,
    originalMatchCount,
    clinicalDelta: matchCount - originalMatchCount,
  };
}

/**
 * Generates N incompatible (Donor_k, Patient_k) pairs (incompatible under the
 * clinical ABO/Rh + tissue rule so the same registry works cleanly across both
 * compatibility matrix toggles).
 */
export function generateIncompatiblePairs(numPairs: number, seed: number): IncompatiblePair[] {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const pairs: IncompatiblePair[] = [];
  let guard = 0;

  while (pairs.length < numPairs && guard < numPairs * 80) {
    guard += 1;
    const donorBloodIdx = sampleBloodIdx(rng);
    const donorTissueIdx = sampleTissueIdx(rng);
    const patientBloodIdx = sampleBloodIdx(rng);
    const patientTissueIdx = sampleTissueIdx(rng);

    if (
      isPairCompatible(donorBloodIdx, donorTissueIdx, patientBloodIdx, patientTissueIdx, 'clinical')
    ) {
      continue;
    }

    const id = pairs.length;
    pairs.push({
      id,
      label: `K${id + 1}`,
      donorBloodIdx,
      donorBlood: BLOOD_TYPES[donorBloodIdx],
      donorTissueIdx,
      donorTissue: TISSUE_TYPES[donorTissueIdx],
      patientBloodIdx,
      patientBlood: BLOOD_TYPES[patientBloodIdx],
      patientTissueIdx,
      patientTissue: TISSUE_TYPES[patientTissueIdx],
    });
  }

  return pairs;
}

function buildPairedGraph(
  pairs: IncompatiblePair[],
  matrixMode: BloodMatrixMode,
): {
  adjSets: Set<number>[];
  adjLists: number[][];
  directedEdges: DirectedPairEdge[];
  potentialRhUnlockedEdges: DirectedPairEdge[];
  unlockedEdgeKeys: Set<string>;
} {
  const n = pairs.length;
  const adjSets: Set<number>[] = Array.from({ length: n }, () => new Set<number>());
  const adjLists: number[][] = Array.from({ length: n }, () => []);
  const directedEdges: DirectedPairEdge[] = [];
  const potentialRhUnlockedEdges: DirectedPairEdge[] = [];
  const unlockedEdgeKeys = new Set<string>();

  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue;
      if (pairs[i].donorTissueIdx !== pairs[j].patientTissueIdx) continue;
      const rhUnlocked = isClinicalRhUnlocked(pairs[i].donorBloodIdx, pairs[j].patientBloodIdx);
      if (rhUnlocked) {
        potentialRhUnlockedEdges.push({ from: i, to: j, unlockedByClinicalRh: true });
        unlockedEdgeKeys.add(`${i}:${j}`);
      }
      if (isBloodCompatible(pairs[i].donorBloodIdx, pairs[j].patientBloodIdx, matrixMode)) {
        adjSets[i].add(j);
        adjLists[i].push(j);
        directedEdges.push({ from: i, to: j, unlockedByClinicalRh: rhUnlocked });
      }
    }
  }

  return { adjSets, adjLists, directedEdges, potentialRhUnlockedEdges, unlockedEdgeKeys };
}

function enumerateCycles(
  n: number,
  adjSets: Set<number>[],
  unlockedEdgeKeys: Set<string>,
): ExchangeCycle[] {
  const cycles: ExchangeCycle[] = [];

  // 2-cycles: a < b with a -> b and b -> a
  for (let a = 0; a < n; a += 1) {
    for (let b = a + 1; b < n; b += 1) {
      if (adjSets[a].has(b) && adjSets[b].has(a)) {
        cycles.push({
          nodes: [a, b],
          size: 2,
          mask: (1 << a) | (1 << b),
          usesUnlockedRhEdge:
            unlockedEdgeKeys.has(`${a}:${b}`) || unlockedEdgeKeys.has(`${b}:${a}`),
        });
      }
    }
  }

  // 3-cycles: canonical smallest vertex a, a < b, a < c, b !== c, a -> b -> c -> a
  for (let a = 0; a < n; a += 1) {
    for (const b of adjSets[a]) {
      if (b <= a) continue;
      for (const c of adjSets[b]) {
        if (c <= a || c === b) continue;
        if (adjSets[c].has(a)) {
          cycles.push({
            nodes: [a, b, c],
            size: 3,
            mask: (1 << a) | (1 << b) | (1 << c),
            usesUnlockedRhEdge:
              unlockedEdgeKeys.has(`${a}:${b}`) ||
              unlockedEdgeKeys.has(`${b}:${c}`) ||
              unlockedEdgeKeys.has(`${c}:${a}`),
          });
        }
      }
    }
  }

  return cycles;
}

/**
 * Exact maximum-transplants vertex-disjoint packing of 2-cycles and 3-cycles
 * via bitmask branch-and-bound. Tie-breaks toward more 2-way swaps (simpler logistics).
 */
function findExactCyclePacking(n: number, cycles: ExchangeCycle[]): ExchangeCycle[] {
  if (cycles.length === 0) return [];

  // Sort 3-cycles first for fast initial lower bound, then 2-cycles
  const ordered = [...cycles].sort((a, b) => b.size - a.size);
  const suffixUnionMask = new Int32Array(ordered.length + 1);
  for (let i = ordered.length - 1; i >= 0; i -= 1) {
    suffixUnionMask[i] = suffixUnionMask[i + 1] | ordered[i].mask;
  }

  const popcount = (mask: number): number => {
    let x = mask;
    let c = 0;
    while (x !== 0) {
      x &= x - 1;
      c += 1;
    }
    return c;
  };

  let bestWeight = 0;
  let bestTwoCount = -1;
  let bestChosen: number[] = [];
  const chosen: number[] = [];
  const fullMask = (1 << n) - 1;

  const dfs = (idx: number, usedMask: number, weight: number, twoCount: number) => {
    if (weight > bestWeight || (weight === bestWeight && twoCount > bestTwoCount)) {
      bestWeight = weight;
      bestTwoCount = twoCount;
      bestChosen = [...chosen];
    }

    if (idx >= ordered.length) return;

    const availableNodes = popcount((fullMask ^ usedMask) & suffixUnionMask[idx]);
    if (weight + availableNodes < bestWeight) return;

    const cyc = ordered[idx];
    if ((usedMask & cyc.mask) === 0) {
      chosen.push(idx);
      dfs(idx + 1, usedMask | cyc.mask, weight + cyc.size, twoCount + (cyc.size === 2 ? 1 : 0));
      chosen.pop();
    }

    dfs(idx + 1, usedMask, weight, twoCount);
  };

  dfs(0, 0, 0, 0);

  // Present 2-way swaps first, then 3-way rings for clean step playback
  return bestChosen
    .map((i) => ordered[i])
    .sort((a, b) => a.size - b.size || a.nodes[0] - b.nodes[0]);
}

export function solvePairedExchange(
  pairs: IncompatiblePair[],
  matrixMode: BloodMatrixMode,
): PairedExchangeSolution {
  const n = pairs.length;
  const { adjSets, adjLists, directedEdges, potentialRhUnlockedEdges, unlockedEdgeKeys } =
    buildPairedGraph(pairs, matrixMode);

  const candidateCycles = enumerateCycles(n, adjSets, unlockedEdgeKeys);
  const selectedCycles = findExactCyclePacking(n, candidateCycles);

  const bipartiteUpperBound = runShortestAugmentingMatching(adjLists, n, n).matchedEdges.length;

  let originalMatchCount = selectedCycles.reduce((acc, c) => acc + c.size, 0);
  if (matrixMode === 'clinical') {
    const origGraph = buildPairedGraph(pairs, 'original');
    const origCycles = enumerateCycles(n, origGraph.adjSets, origGraph.unlockedEdgeKeys);
    const origPacking = findExactCyclePacking(n, origCycles);
    originalMatchCount = origPacking.reduce((acc, c) => acc + c.size, 0);
  }

  let runningTransplants = 0;
  const steps: PairedExchangeStep[] = selectedCycles.map((cyc, idx) => {
    runningTransplants += cyc.size;
    return {
      stepNumber: idx + 1,
      addedCycle: cyc,
      cyclesSnapshot: selectedCycles.slice(0, idx + 1),
      transplantsSoFar: runningTransplants,
    };
  });

  const matchCount = runningTransplants;
  const twoWayCount = selectedCycles.filter((c) => c.size === 2).length;
  const threeWayCount = selectedCycles.filter((c) => c.size === 3).length;

  let unlockedMatchedCount = 0;
  if (matrixMode === 'clinical') {
    for (const cyc of selectedCycles) {
      for (let i = 0; i < cyc.nodes.length; i += 1) {
        const u = cyc.nodes[i];
        const v = cyc.nodes[(i + 1) % cyc.nodes.length];
        if (unlockedEdgeKeys.has(`${u}:${v}`)) {
          unlockedMatchedCount += 1;
        }
      }
    }
  }

  return {
    pairs,
    directedEdges,
    potentialRhUnlockedEdges,
    candidateCyclesCount: candidateCycles.length,
    selectedCycles,
    steps,
    matchCount,
    twoWayCount,
    threeWayCount,
    bipartiteUpperBound,
    matchRate: n > 0 ? matchCount / n : 0,
    unlockedFeasibleCount: potentialRhUnlockedEdges.length,
    unlockedMatchedCount,
    originalMatchCount,
    clinicalDelta: matchCount - originalMatchCount,
  };
}
