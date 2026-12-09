import { Subject } from "@/db/schema";

export type Empty = undefined | null;

export type PartAverage = {
  partId: number,
  parentId: number | Empty,
  name: string,
  weight: number,
  effectiveWeight: number,
  rawAverage: number | Empty,
  average: number | Empty,
  rounding: number | Empty,
  gradeAmount: number,
  children?: PartAverage[],
}

export type Average = {
  subjectId: number,
  gradeAverage: number | Empty,
  rawGradeAverage?: number | Empty,
  gradeAmount: number,
  gradeWeightedAmount: number,
  gradeSum: number | Empty,
  gradeWeightedSum: number | Empty,
  passing: boolean | Empty,
  partAverages?: PartAverage[],
  unassignedGradeAmount?: number,
}

export type AverageWithSubject = {
  subject: Subject,
  average?: Average | Empty,
  partCount?: number,
}
