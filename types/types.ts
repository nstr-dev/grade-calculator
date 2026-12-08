import { Subject } from "@/db/schema";

export type Empty = undefined | null;

export type PartAverage = {
  partId: number,
  name: string,
  weight: number,
  effectiveWeight: number,
  average: number | Empty,
  gradeAmount: number,
}

export type Average = {
  subjectId: number,
  gradeAverage: number | Empty,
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
}
