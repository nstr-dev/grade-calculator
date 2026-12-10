import { getDefaultPreferences } from "@/lib/utils";

const defaults = getDefaultPreferences();

export const LANDING_SCALE = {
  min: defaults.minimumGrade!,
  max: defaults.maximumGrade!,
  passing: defaults.passingGrade!,
};

export type LandingGrade = { value: number; weight: number };

export type LandingResult = {
  average: number | null;
  passing: boolean | null;
  required: number;
  status: "required" | "safe" | "unreachable";
  extraExams: number;
};

// Same approach as the required grades card in the app, for a single subject
// on the default scale.
export function calculateLanding(
  grades: LandingGrade[],
  nextWeight: number
): LandingResult {
  const { min, max, passing } = LANDING_SCALE;
  const valid = grades.filter(
    (g) => Number.isFinite(g.value) && Number.isFinite(g.weight) && g.weight > 0
  );
  let sum = valid.reduce((acc, g) => acc + g.value * g.weight, 0);
  const totalWeight = valid.reduce((acc, g) => acc + g.weight, 0);
  const average = totalWeight > 0 ? sum / totalWeight : null;
  const weight = nextWeight > 0 ? nextWeight : 1;

  let count = totalWeight + weight;
  let required = (passing * count - sum) / weight;

  if (required <= min)
    return {
      average,
      passing: average === null ? null : average >= passing,
      required: min,
      status: "safe",
      extraExams: 0,
    };

  let extraExams = 0;
  while (required > max && extraExams < 1000) {
    count += weight;
    sum += max * weight;
    extraExams++;
    required = (passing * count - sum) / weight;
  }

  return {
    average,
    passing: average === null ? null : average >= passing,
    required,
    status: extraExams > 0 ? "unreachable" : "required",
    extraExams,
  };
}

const DRAFT_KEY = "landing-calculator-draft";

export type LandingDraft = { subject: string; grades: LandingGrade[] };

export function saveLandingDraft(draft: LandingDraft) {
  try {
    if (draft.grades.length === 0) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // storage unavailable, the draft is optional
  }
}

export function readLandingDraft(): LandingDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    const grades = Array.isArray(draft?.grades)
      ? draft.grades.filter(
          (g: unknown): g is LandingGrade =>
            typeof (g as LandingGrade)?.value === "number" &&
            typeof (g as LandingGrade)?.weight === "number" &&
            (g as LandingGrade).weight > 0
        )
      : [];
    if (typeof draft?.subject !== "string" || grades.length === 0) return null;
    return { subject: draft.subject.trim().slice(0, 60), grades };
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
