import { getDefaultPreferences } from "@/lib/utils";

const defaults = getDefaultPreferences();

export type LandingScale = {
  min: number;
  max: number;
  passing: number;
  inverse: boolean;
};

export const DEFAULT_LANDING_SCALE: LandingScale = {
  min: defaults.minimumGrade!,
  max: defaults.maximumGrade!,
  passing: defaults.passingGrade!,
  inverse: defaults.passingInverse!,
};

export function isValidScale(scale: LandingScale) {
  return (
    Number.isFinite(scale.min) &&
    Number.isFinite(scale.max) &&
    Number.isFinite(scale.passing) &&
    scale.min < scale.max &&
    scale.passing >= scale.min &&
    scale.passing <= scale.max
  );
}

export function isSameScale(a: LandingScale, b: LandingScale) {
  return (
    a.min === b.min &&
    a.max === b.max &&
    a.passing === b.passing &&
    a.inverse === b.inverse
  );
}

export function isInScale(value: number, scale: LandingScale) {
  return value >= scale.min && value <= scale.max;
}

export function doesLandingGradePass(value: number, scale: LandingScale) {
  return scale.inverse ? value <= scale.passing : value >= scale.passing;
}

export type LandingGrade = { value: number; weight: number };

export type LandingResult = {
  average: number | null;
  passing: boolean | null;
  required: number;
  status: "required" | "safe" | "unreachable";
  // Extra exams at the best grade needed on top of the next one.
  extraExams: number;
};

// Same approach as the required grades card in the app, for a single subject.
export function calculateLanding(
  grades: LandingGrade[],
  nextWeight: number,
  scale: LandingScale
): LandingResult {
  const { min, max, passing, inverse } = scale;
  const valid = grades.filter(
    (g) =>
      Number.isFinite(g.value) &&
      Number.isFinite(g.weight) &&
      g.weight > 0 &&
      isInScale(g.value, scale)
  );
  let sum = valid.reduce((acc, g) => acc + g.value * g.weight, 0);
  const totalWeight = valid.reduce((acc, g) => acc + g.weight, 0);
  const average = totalWeight > 0 ? sum / totalWeight : null;
  const weight = nextWeight > 0 ? nextWeight : 1;
  const best = inverse ? min : max;
  const worst = inverse ? max : min;

  const base = {
    average,
    passing: average === null ? null : doesLandingGradePass(average, scale),
  };

  let count = totalWeight + weight;
  let required = (passing * count - sum) / weight;

  // Even the worst grade keeps the subject passing.
  if (inverse ? required >= worst : required <= worst)
    return { ...base, required: worst, status: "safe", extraExams: 0 };

  let extraExams = 0;
  while ((inverse ? required < best : required > best) && extraExams < 1000) {
    count += weight;
    sum += best * weight;
    extraExams++;
    required = (passing * count - sum) / weight;
  }

  return {
    ...base,
    required,
    status: extraExams > 0 ? "unreachable" : "required",
    extraExams,
  };
}

const DRAFT_KEY = "landing-calculator-draft";

export type LandingDraft = {
  subject: string;
  grades: LandingGrade[];
  scale?: LandingScale;
};

export function saveLandingDraft(draft: LandingDraft) {
  try {
    const customScale =
      draft.scale && !isSameScale(draft.scale, DEFAULT_LANDING_SCALE);
    if (draft.grades.length === 0 && !customScale)
      localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // storage unavailable, the draft is optional
  }
}

function parseScale(value: unknown): LandingScale | undefined {
  const s = value as LandingScale | undefined;
  if (
    typeof s?.min !== "number" ||
    typeof s?.max !== "number" ||
    typeof s?.passing !== "number" ||
    typeof s?.inverse !== "boolean"
  )
    return undefined;
  const scale = { min: s.min, max: s.max, passing: s.passing, inverse: s.inverse };
  return isValidScale(scale) ? scale : undefined;
}

export function readLandingDraft(): LandingDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    const scale = parseScale(draft?.scale);
    const grades = Array.isArray(draft?.grades)
      ? draft.grades.filter(
          (g: unknown): g is LandingGrade =>
            typeof (g as LandingGrade)?.value === "number" &&
            typeof (g as LandingGrade)?.weight === "number" &&
            (g as LandingGrade).weight > 0 &&
            isInScale((g as LandingGrade).value, scale ?? DEFAULT_LANDING_SCALE)
        )
      : [];
    if (typeof draft?.subject !== "string") return null;
    if (grades.length === 0 && !scale) return null;
    return { subject: draft.subject.trim().slice(0, 60), grades, scale };
  } catch {
    return null;
  }
}

export function clearLandingDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
}
