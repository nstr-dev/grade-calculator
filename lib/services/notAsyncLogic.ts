import { Grade, GradeWithSubject, Preferences, SubjectPart } from "@/db/schema";
import { ExportableData, importData } from "@/lib/services/export-service";
import { clearUserSubjectsGradesByCategory } from "@/lib/services/user-service";
import { importFailedToast } from "@/lib/toasts";
import { secondsSinceMidnight } from "@/lib/utils";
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
  parts: SubjectPart[] = []
): SubjectAverageResult | undefined {
  const valid = grades.filter(
    (grade) => grade.value !== null && grade.value !== undefined
  );
  const partIds = new Set(parts.map((part) => part.id));
  const assigned = valid.filter(
    (grade) => grade.part_fk !== null && partIds.has(grade.part_fk)
  );

  if (parts.length === 0 || assigned.length === 0) {
    const flat = weightedMean(valid);
    if (flat.average === undefined) return undefined;
    return {
      gradeAverage: flat.average,
      gradeAmount: valid.length,
      gradeWeightedAmount: flat.totalWeight,
      gradeSum: flat.sum,
      gradeWeightedSum: flat.weightedSum,
    };
  }

  const perPart = parts.map((part) => {
    const partGrades = assigned.filter((grade) => grade.part_fk === part.id);
    return { part, grades: partGrades, ...weightedMean(partGrades) };
  });
  const activeWeight = perPart
    .filter((entry) => entry.average !== undefined)
    .reduce((acc, entry) => acc + (entry.part.weight ?? 0), 0);

  const counted = weightedMean(assigned);
  if (activeWeight <= 0 || counted.totalWeight <= 0) return undefined;

  const average =
    perPart.reduce(
      (acc, entry) =>
        entry.average === undefined
          ? acc
          : acc + entry.average * (entry.part.weight ?? 0),
      0
    ) / activeWeight;

  const partAverages: PartAverage[] = perPart.map((entry) => ({
    partId: entry.part.id,
    name: entry.part.name,
    weight: entry.part.weight,
    effectiveWeight:
      entry.average === undefined ? 0 : entry.part.weight / activeWeight,
    average: entry.average,
    gradeAmount: entry.grades.length,
  }));

  return {
    gradeAverage: average,
    gradeAmount: assigned.length,
    gradeWeightedAmount: counted.totalWeight,
    gradeSum: counted.sum,
    gradeWeightedSum: average * counted.totalWeight,
    partAverages,
    unassignedGradeAmount: valid.length - assigned.length,
  };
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
