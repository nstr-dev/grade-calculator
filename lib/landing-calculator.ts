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
