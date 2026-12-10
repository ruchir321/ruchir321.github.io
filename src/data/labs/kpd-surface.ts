/**
 * Verified empirical 11x11 MILP sweep results (605 runs: 5 seeded trials per cell)
 * and Canadian Blood Services ABO/Rh + tissue compatibility matrices for the
 * Kidney Paired Donation Optimization workbench.
 */

export const KPD_GRID_SIZES = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100] as const;

/**
 * Exact 121 verified 5-trial cell means from output/simulation_results.png.
 * Indexed as KPD_SURFACE_MEANS[patientIdx][donorIdx], where both axes follow
 * KPD_GRID_SIZES (50..100 in steps of 5).
 */
export const KPD_SURFACE_MEANS: readonly (readonly number[])[] = [
  // P = 50
  [34.2, 40.0, 41.6, 38.2, 43.8, 40.2, 45.2, 47.0, 46.0, 46.0, 48.2],
  // P = 55
  [40.0, 42.4, 42.8, 43.6, 47.8, 46.0, 49.6, 51.2, 49.2, 49.4, 52.4],
  // P = 60
  [39.4, 40.8, 41.0, 46.6, 49.2, 51.8, 52.0, 50.8, 54.0, 52.8, 57.2],
  // P = 65
  [39.8, 44.4, 45.4, 48.6, 52.4, 52.2, 53.0, 54.0, 56.2, 56.8, 58.6],
  // P = 70
  [40.8, 42.8, 47.8, 52.6, 50.6, 55.6, 58.2, 59.4, 60.6, 63.0, 61.2],
  // P = 75
  [44.0, 48.6, 50.2, 52.8, 54.8, 57.6, 57.0, 59.8, 62.8, 65.8, 67.2],
  // P = 80
  [42.6, 48.6, 50.2, 52.8, 58.2, 64.8, 62.6, 64.6, 63.8, 68.0, 65.8],
  // P = 85
  [45.0, 47.6, 51.8, 55.0, 60.4, 61.0, 63.6, 67.4, 67.4, 68.6, 73.2],
  // P = 90
  [45.2, 49.4, 51.2, 57.6, 58.4, 60.8, 69.6, 68.8, 70.0, 72.2, 75.0],
  // P = 95
  [45.0, 46.8, 55.6, 55.6, 61.2, 63.2, 64.8, 72.0, 67.6, 77.2, 77.4],
  // P = 100
  [46.2, 50.6, 52.8, 58.2, 60.2, 63.4, 67.4, 75.4, 73.6, 78.8, 79.2],
] as const;

export const KPD_SURFACE_MIN = 34.2;
export const KPD_SURFACE_MAX = 79.2;

export const KPD_PEAK_MEAN = {
  donors: 100,
  patients: 100,
  donorIdx: 10,
  patientIdx: 10,
  meanMatches: 79.2,
  ratio: 1.0,
  trialsPerCell: 5,
} as const;

export const KPD_PEAK_TRIAL = {
  donors: 95,
  patients: 100,
  donorIdx: 9,
  patientIdx: 10,
  singleTrialMatches: 87,
  cellMeanMatches: 78.8,
  ratio: 0.95,
  totalRuns: 605,
} as const;

export const BLOOD_TYPES = ['AB+', 'A+', 'B+', 'O+', 'AB-', 'A-', 'B-', 'O-'] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

/** Empirical ABO/Rh population probabilities (sum = 1.000). */
export const BLOOD_TYPE_PROBS: readonly number[] = [
  0.034, // AB+
  0.357, // A+
  0.085, // B+
  0.374, // O+
  0.006, // AB-
  0.063, // A-
  0.015, // B-
  0.066, // O-
] as const;

export const TISSUE_TYPES = ['T1', 'T2', 'T3', 'T4', 'T5'] as const;
export type TissueType = (typeof TISSUE_TYPES)[number];

/** Uniform 5-class tissue-type probabilities (0.2 each). */
export const TISSUE_TYPE_PROBS: readonly number[] = [0.2, 0.2, 0.2, 0.2, 0.2] as const;

export type BloodMatrixMode = 'original' | 'clinical';

/**
 * Original repository M_blood[donorIdx][patientIdx] matrix in BLOOD_TYPES order:
 * ['AB+', 'A+', 'B+', 'O+', 'AB-', 'A-', 'B-', 'O-'].
 * Omits A- -> A+ ([5][1]) and B- -> B+ ([6][2]).
 */
export const M_BLOOD_ORIGINAL: readonly (readonly (0 | 1)[])[] = [
  // Donor AB+
  [1, 0, 0, 0, 0, 0, 0, 0],
  // Donor A+
  [1, 1, 0, 0, 0, 0, 0, 0],
  // Donor B+
  [1, 0, 1, 0, 0, 0, 0, 0],
  // Donor O+
  [1, 1, 1, 1, 0, 0, 0, 0],
  // Donor AB-
  [1, 0, 0, 0, 1, 0, 0, 0],
  // Donor A- (A- -> A+ is 0 in original repo matrix)
  [1, 0, 0, 0, 1, 1, 0, 0],
  // Donor B- (B- -> B+ is 0 in original repo matrix)
  [1, 0, 0, 0, 1, 0, 1, 0],
  // Donor O-
  [1, 1, 1, 1, 1, 1, 1, 1],
] as const;

/**
 * Clinically corrected ABO/Rh M_blood[donorIdx][patientIdx] matrix where
 * Rh-negative donors A- and B- can also donate to Rh-positive A+ and B+ recipients.
 */
export const M_BLOOD_CLINICAL: readonly (readonly (0 | 1)[])[] = [
  // Donor AB+
  [1, 0, 0, 0, 0, 0, 0, 0],
  // Donor A+
  [1, 1, 0, 0, 0, 0, 0, 0],
  // Donor B+
  [1, 0, 1, 0, 0, 0, 0, 0],
  // Donor O+
  [1, 1, 1, 1, 0, 0, 0, 0],
  // Donor AB-
  [1, 0, 0, 0, 1, 0, 0, 0],
  // Donor A- (A- -> A+ corrected to 1)
  [1, 1, 0, 0, 1, 1, 0, 0],
  // Donor B- (B- -> B+ corrected to 1)
  [1, 0, 1, 0, 1, 0, 1, 0],
  // Donor O-
  [1, 1, 1, 1, 1, 1, 1, 1],
] as const;

export function isBloodCompatible(
  donorBloodIdx: number,
  patientBloodIdx: number,
  mode: BloodMatrixMode,
): boolean {
  const matrix = mode === 'clinical' ? M_BLOOD_CLINICAL : M_BLOOD_ORIGINAL;
  return matrix[donorBloodIdx]?.[patientBloodIdx] === 1;
}

/** True when (donor -> patient) is unlocked specifically by the A- -> A+ or B- -> B+ clinical Rh fix. */
export function isClinicalRhUnlocked(donorBloodIdx: number, patientBloodIdx: number): boolean {
  return (
    M_BLOOD_CLINICAL[donorBloodIdx]?.[patientBloodIdx] === 1 &&
    M_BLOOD_ORIGINAL[donorBloodIdx]?.[patientBloodIdx] === 0
  );
}
