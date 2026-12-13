import { Subject } from "@/db/schema";

export type Empty = undefined | null;

export type CategoryAverage = {
  categoryId: number,
  parentId: number | Empty,
  name: string,
  weight: number,
  effectiveWeight: number,
  rawAverage: number | Empty,
  average: number | Empty,
  rounding: number | Empty,
  gradeAmount: number,
  children?: CategoryAverage[],
}

export type Average = {
  subjectId: number,
  gradeAverage: number | Empty,
  rawGradeAverage?: number,
  gradeAmount: number,
  gradeWeightedAmount: number,
  gradeSum: number | Empty,
  gradeWeightedSum: number | Empty,
  passing: boolean | Empty,
  categoryAverages?: CategoryAverage[],
  unassignedGradeAmount?: number,
}

export type AverageWithSubject = {
  subject: Subject,
  average?: Average | Empty,
  categoryCount?: number,
}
