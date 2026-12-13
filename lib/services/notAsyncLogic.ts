import { Grade, GradeWithSubject, Preferences, SubjectCategory } from "@/db/schema";
import { ExportableData, importData } from "@/lib/services/export-service";
import { clearUserSubjectsGradesByGradebook } from "@/lib/services/user-service";
import { importFailedToast } from "@/lib/toasts";
import { roundToStep, secondsSinceMidnight } from "@/lib/utils";
import { Average, AverageWithSubject, Empty, CategoryAverage } from "@/types/types";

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
  categories: SubjectCategory[] = [],
  subjectRounding?: number | null
): SubjectAverageResult | undefined {
  const valid = grades.filter(
    (grade) => grade.value !== null && grade.value !== undefined
  );
  const leafIds = new Set(leafCategories(categories).map((category) => category.id));
  const assigned = valid.filter(
    (grade) => grade.category_fk !== null && leafIds.has(grade.category_fk)
  );

  if (categories.length === 0 || assigned.length === 0) {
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

  const evaluate = (category: SubjectCategory, share: number): CategoryAverage => {
    const children = childCategories(categories, category.id);
    if (children.length === 0) {
      const categoryGrades = assigned.filter((grade) => grade.category_fk === category.id);
      const raw = weightedMean(categoryGrades).average;
      return {
        categoryId: category.id,
        parentId: category.parent_fk,
        name: categoryLabel(category, categories),
        weight: category.weight,
        effectiveWeight: raw === undefined ? 0 : share,
        rawAverage: raw,
        average: raw === undefined ? undefined : roundToStep(raw, category.rounding),
        rounding: category.rounding,
        gradeAmount: categoryGrades.length,
      };
    }
    const combined = combine(children, share);
    return {
      categoryId: category.id,
      parentId: category.parent_fk,
      name: categoryLabel(category, categories),
      weight: category.weight,
      effectiveWeight: combined.raw === undefined ? 0 : share,
      rawAverage: combined.raw,
      average:
        combined.raw === undefined
          ? undefined
          : roundToStep(combined.raw, category.rounding),
      rounding: category.rounding,
      gradeAmount: combined.entries.reduce(
        (acc, entry) => acc + entry.gradeAmount,
        0
      ),
      children: combined.entries,
    };
  };

  const combine = (level: SubjectCategory[], share: number) => {
    const activeWeight = level
      .filter((category) => hasGrades(category))
      .reduce((acc, category) => acc + (category.weight ?? 0), 0);
    const entries = level.map((category) =>
      evaluate(
        category,
        activeWeight > 0 && hasGrades(category)
          ? (share * (category.weight ?? 0)) / activeWeight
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

  const hasGrades = (category: SubjectCategory): boolean => {
    const children = childCategories(categories, category.id);
    if (children.length === 0)
      return assigned.some((grade) => grade.category_fk === category.id);
    return children.some(hasGrades);
  };

  const result = combine(childCategories(categories, null), 1);
  if (result.raw === undefined) return undefined;
  const average = roundToStep(result.raw, subjectRounding);

  return {
    gradeAverage: average,
    rawGradeAverage: result.raw,
    gradeAmount: assigned.length,
    gradeWeightedAmount: counted.totalWeight,
    gradeSum: counted.sum,
    gradeWeightedSum: average * counted.totalWeight,
    categoryAverages: result.entries,
    unassignedGradeAmount: valid.length - assigned.length,
  };
}

export function childCategories(
  categories: SubjectCategory[],
  parentId: number | null
): SubjectCategory[] {
  return categories.filter((category) => (category.parent_fk ?? null) === parentId);
}

export function categoryLabel(category: SubjectCategory, categories: SubjectCategory[]): string {
  if (category.name) return category.name;
  return childCategories(categories, category.id)
    .map((child) => child.name)
    .filter(Boolean)
    .join(" + ");
}

export function leafCategoryLabel(category: SubjectCategory, categories: SubjectCategory[]): string {
  const parent = categories.find((entry) => entry.id === category.parent_fk);
  return parent?.name ? `${parent.name} › ${category.name}` : category.name ?? "";
}

export function leafCategories(categories: SubjectCategory[]): SubjectCategory[] {
  const parentIds = new Set(categories.map((category) => category.parent_fk));
  return categories.filter((category) => !parentIds.has(category.id));
}

export function flattenCategoryAverages(categoryAverages: CategoryAverage[] = []) {
  return categoryAverages.flatMap((category): CategoryAverage[] =>
    category.children ? flattenCategoryAverages(category.children) : [category]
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

export function importFromJSON(purge: boolean = true, gradebookId: number) {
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
          clearUserSubjectsGradesByGradebook(gradebookId).then(() => {
            importData(data, purge, gradebookId).then(() => {
              window.location.reload();
            });
          });
        } else {
          importData(data, purge, gradebookId).then(() => {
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
  gradebookId?: number | undefined
) {
  try {
    if (purge) {
      navigator.clipboard.readText().then((text) => {
        if (!validateJSON(text)) return importFailedToast();
        clearUserSubjectsGradesByGradebook(gradebookId!).then(() => {
          const data = JSON.parse(text) as ExportableData;
          importData(data, purge, gradebookId).then(() => {
            window.location.reload();
          });
        });
      });
    } else {
      navigator.clipboard.readText().then((text) => {
        if (!validateJSON(text)) return importFailedToast();
        const data = JSON.parse(text) as ExportableData;
        importData(data, purge, gradebookId).then(() => {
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
