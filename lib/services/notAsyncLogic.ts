import { Grade, GradeWithSubject, Preferences, SubjectPart } from "@/db/schema";
import { ExportableData, importData } from "@/lib/services/export-service";
import { clearUserSubjectsGradesByCategory } from "@/lib/services/user-service";
import { importFailedToast } from "@/lib/toasts";
import { roundToStep, secondsSinceMidnight } from "@/lib/utils";
import { Average, AverageWithSubject, Empty, PartAverage } from "@/types/types";

export function doesGradePass(
  grade: number,
  preferences: Preferences,
  simulatedGoalGrade?: number | Empty
): boolean {
  const passing = simulatedGoalGrade || preferences?.passingGrade!;
  if (preferences.passingInverse) {
    return grade <= passing;
  }
  return grade >= passing;
}

export type SubjectAverageResult = Omit<Average, "subjectId" | "passing">;

function weightedMean(grades: Grade[]) {
  let sum = 0;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const grade of grades) {
    const weight = grade.weight ?? 1;
    sum += grade.value!;
    weightedSum += grade.value! * weight;
    totalWeight += weight;
  }
  return {
    sum,
    weightedSum,
    totalWeight,
    average: totalWeight > 0 ? weightedSum / totalWeight : undefined,
  };
}

export function computeSubjectAverage(
  grades: Grade[],
  parts: SubjectPart[] = [],
  subjectRounding?: number | null
): SubjectAverageResult | undefined {
  const valid = grades.filter(
    (grade) => grade.value !== null && grade.value !== undefined
  );
  const leafIds = new Set(leafParts(parts).map((part) => part.id));
  const assigned = valid.filter(
    (grade) => grade.part_fk !== null && leafIds.has(grade.part_fk)
  );

  if (parts.length === 0 || assigned.length === 0) {
    const flat = weightedMean(valid);
    if (flat.average === undefined) return undefined;
    return {
      gradeAverage: roundToStep(flat.average, subjectRounding),
      rawGradeAverage: flat.average,
      gradeAmount: valid.length,
      gradeWeightedAmount: flat.totalWeight,
      gradeSum: flat.sum,
      gradeWeightedSum: flat.weightedSum,
    };
  }

  const counted = weightedMean(assigned);
  if (counted.totalWeight <= 0) return undefined;

  const evaluate = (part: SubjectPart, share: number): PartAverage => {
    const children = childParts(parts, part.id);
    if (children.length === 0) {
      const partGrades = assigned.filter((grade) => grade.part_fk === part.id);
      const raw = weightedMean(partGrades).average;
      return {
        partId: part.id,
        parentId: part.parent_fk,
        name: partLabel(part, parts),
        weight: part.weight,
        effectiveWeight: raw === undefined ? 0 : share,
        rawAverage: raw,
        average: raw === undefined ? undefined : roundToStep(raw, part.rounding),
        rounding: part.rounding,
        gradeAmount: partGrades.length,
      };
    }
    const combined = combine(children, share);
    return {
      partId: part.id,
      parentId: part.parent_fk,
      name: partLabel(part, parts),
      weight: part.weight,
      effectiveWeight: combined.raw === undefined ? 0 : share,
      rawAverage: combined.raw,
      average:
        combined.raw === undefined
          ? undefined
          : roundToStep(combined.raw, part.rounding),
      rounding: part.rounding,
      gradeAmount: combined.entries.reduce(
        (acc, entry) => acc + entry.gradeAmount,
        0
      ),
      children: combined.entries,
    };
  };

  const combine = (level: SubjectPart[], share: number) => {
    const activeWeight = level
      .filter((part) => hasGrades(part))
      .reduce((acc, part) => acc + (part.weight ?? 0), 0);
    const entries = level.map((part) =>
      evaluate(
        part,
        activeWeight > 0 && hasGrades(part)
          ? (share * (part.weight ?? 0)) / activeWeight
          : 0
      )
    );
    const raw =
      activeWeight > 0
        ? entries.reduce(
            (acc, entry, index) =>
              entry.average === undefined || entry.average === null
                ? acc
                : acc + entry.average * (level[index].weight ?? 0),
            0
          ) / activeWeight
        : undefined;
    return { raw, entries };
  };

  const hasGrades = (part: SubjectPart): boolean => {
    const children = childParts(parts, part.id);
    if (children.length === 0)
      return assigned.some((grade) => grade.part_fk === part.id);
    return children.some(hasGrades);
  };

  const result = combine(childParts(parts, null), 1);
  if (result.raw === undefined) return undefined;
  const average = roundToStep(result.raw, subjectRounding);

  return {
    gradeAverage: average,
    rawGradeAverage: result.raw,
    gradeAmount: assigned.length,
    gradeWeightedAmount: counted.totalWeight,
    gradeSum: counted.sum,
    gradeWeightedSum: average * counted.totalWeight,
    partAverages: result.entries,
    unassignedGradeAmount: valid.length - assigned.length,
  };
}

export function childParts(
  parts: SubjectPart[],
  parentId: number | null
): SubjectPart[] {
  return parts.filter((part) => (part.parent_fk ?? null) === parentId);
}

export function partLabel(part: SubjectPart, parts: SubjectPart[]): string {
  if (part.name) return part.name;
  return childParts(parts, part.id)
    .map((child) => child.name)
    .filter(Boolean)
    .join(" + ");
}

export function leafPartLabel(part: SubjectPart, parts: SubjectPart[]): string {
  const parent = parts.find((entry) => entry.id === part.parent_fk);
  return parent?.name ? `${parent.name} › ${part.name}` : part.name ?? "";
}

export function leafParts(parts: SubjectPart[]): SubjectPart[] {
  const parentIds = new Set(parts.map((part) => part.parent_fk));
  return parts.filter((part) => !parentIds.has(part.id));
}

export function flattenPartAverages(partAverages: PartAverage[] = []) {
  return partAverages.flatMap((part): PartAverage[] =>
    part.children ? flattenPartAverages(part.children) : [part]
  );
}

export function getSubjectAverages(averages: AverageWithSubject[]): number {
  let sum = 0;
  let count = 0;
  for (let average of averages) {
    if (
      average.average &&
      average.average.gradeAverage &&
      average.average.gradeAverage !== 0 &&
      average.subject.weight !== 0
    ) {
      sum += (average.subject.weight || 1) * average.average.gradeAverage;
      count++;
    }
  }
  return count === 0 ? 0 : sum / count;
}

export function getTotalGradeAverages(grades: GradeWithSubject[]): number {
  let sum = 0;
  let count = 0;
  for (let grade of grades) {
    if (grade.grades && grade.grades.value && grade.grades.value !== 0) {
      sum += grade.grades.value;
      count++;
    }
  }
  return count === 0 ? 0 : sum / count;
}

export function exportToJSONFile(
  data: ExportableData,
  filename?: string | Empty
) {
  const json = JSON.stringify(data);
  const timestamp = new Date();
  const readableTimestamp = `${timestamp.getDate()}-${timestamp.getMonth()}-${timestamp.getFullYear()}_${secondsSinceMidnight()}`;
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download =
    filename && filename !== "Default"
      ? `${filename}_${readableTimestamp}.json`
      : `grades_${readableTimestamp}.json`;
  a.click();
}

export function exportToClipboard(data: ExportableData) {
  const json = JSON.stringify(data);
  navigator.clipboard.writeText(json);
}

export function importFromJSON(purge: boolean = true, categoryId: number) {
  try {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async () => {
      const file = input.files![0];
      const reader = new FileReader();
      reader.onload = async () => {
        const json = reader.result as string;
        if (!validateJSON(json)) return importFailedToast();
        const data = JSON.parse(json) as ExportableData;
        if (purge) {
          clearUserSubjectsGradesByCategory(categoryId).then(() => {
            importData(data, purge, categoryId).then(() => {
              window.location.reload();
            });
          });
        } else {
          importData(data, purge, categoryId).then(() => {
            window.location.reload();
          });
        }
      };
      reader.readAsText(file);
    };
    input.click();
  } catch (e) {
    importFailedToast();
  }
}

export function validateJSON(json: string): boolean {
  try {
    const data = JSON.parse(json);

    if (!data) return false;
    if (typeof data !== "object") return false;
    if (!data.subjects || !data.grades) return false;
    if (!Array.isArray(data.subjects) || !Array.isArray(data.grades))
      return false;
    return true;
  } catch (e) {
    return false;
  }
}

export function importFromText(
  purge: boolean = true,
  categoryId?: number | undefined
) {
  try {
    if (purge) {
      navigator.clipboard.readText().then((text) => {
        if (!validateJSON(text)) return importFailedToast();
        clearUserSubjectsGradesByCategory(categoryId!).then(() => {
          const data = JSON.parse(text) as ExportableData;
          importData(data, purge, categoryId).then(() => {
            window.location.reload();
          });
        });
      });
    } else {
      navigator.clipboard.readText().then((text) => {
        if (!validateJSON(text)) return importFailedToast();
        const data = JSON.parse(text) as ExportableData;
        importData(data, purge, categoryId).then(() => {
          window.location.reload();
        });
      });
    }
  } catch (e) {
    importFailedToast();
  }
}

export function getGradeFromPoints(
  points: number,
  maxPoints: number,
  preferences: Preferences
): number {
  if (!preferences.maximumGrade || !preferences.minimumGrade) return 0;

  const percentage = (100 / maxPoints) * points;
  const gradeSpread = preferences.maximumGrade - preferences.minimumGrade;
  const percentageFactor = gradeSpread / 100;

  const grade = preferences.passingInverse
    ? preferences.maximumGrade - percentage * percentageFactor
    : preferences.minimumGrade + percentage * percentageFactor;

  return grade;
}

export function getGradeFromPointsWithBestGradeAtPercentage(
  points: number,
  maxPoints: number,
  bestGradeAtPercentage: number,
  preferences: Preferences
): number {
  if (preferences.maximumGrade == null || preferences.minimumGrade == null)
    return 0;
  const percentage = points === maxPoints ? 100 : (100 / maxPoints) * points;
  const cappedPercentage = Math.min(percentage, bestGradeAtPercentage);
  const ratio = cappedPercentage / bestGradeAtPercentage;

  const gradeSpread = preferences.maximumGrade - preferences.minimumGrade;

  const grade = preferences.passingInverse
    ? preferences.maximumGrade - ratio * gradeSpread
    : preferences.minimumGrade + ratio * gradeSpread;

  return grade;
}
