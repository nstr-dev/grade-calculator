"use server";
import { SubjectPart } from "@/db/schema";
import { logger } from "@/lib/logger";
import { Problem, getProblem } from "@/lib/problem";
import {
  addPartToDb,
  deletePartsFromDb,
  getPartsBySubjectFromDb,
  getPartsBySubjectsFromDb,
  updatePartInDb,
} from "@/lib/repositories/subject-part-repo";
import {
  assignUnassignedGradesToPartInDb,
  getGradesBySubjectFromDb,
} from "@/lib/repositories/grade-repo";
import { getSubjectByIdFromDb } from "@/lib/repositories/subject-repo";
import { getUserId } from "@/lib/services/service-util";

export type SubjectPartInput = {
  id?: number;
  name: string;
  weight: number;
  usePoints?: boolean;
  maxPoints?: number | null;
};

export async function getPartsBySubject(
  subjectId: number
): Promise<SubjectPart[] | Problem> {
  try {
    const userId = await getUserId();
    logger.debug(
      "Getting parts for subject=" + subjectId + " for user=" + userId
    );
    return await getPartsBySubjectFromDb(subjectId, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getPartsBySubjects(
  subjectIds: number[]
): Promise<SubjectPart[] | Problem> {
  try {
    const userId = await getUserId();
    return await getPartsBySubjectsFromDb(subjectIds, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function setSubjectParts(
  subjectId: number,
  parts: SubjectPartInput[],
  assignExistingTo = 0
): Promise<SubjectPart[] | Problem> {
  try {
    const userId = await getUserId();
    const subject = await getSubjectByIdFromDb(subjectId, userId);
    if (!subject) {
      const error: any = new Error("Subject not found");
      error.code = "GC404";
      throw error;
    }

    const cleaned = parts
      .map((part, inputIndex) => ({
        ...part,
        name: part.name.trim(),
        inputIndex,
      }))
      .filter((part) => part.name.length > 0);
    const names = cleaned.map((part) => part.name.toLowerCase());
    if (new Set(names).size !== names.length) {
      const error: any = new Error("Duplicate part names");
      error.code = "GC400";
      throw error;
    }
    if (
      cleaned.some(
        (part) =>
          !Number.isFinite(part.weight) ||
          part.weight <= 0 ||
          (part.maxPoints !== null &&
            part.maxPoints !== undefined &&
            (!Number.isFinite(part.maxPoints) || part.maxPoints <= 0))
      )
    ) {
      const error: any = new Error("Part weights must be positive");
      error.code = "GC400";
      throw error;
    }

    const existing = await getPartsBySubjectFromDb(subjectId, userId);
    const subjectGrades = await getGradesBySubjectFromDb(subjectId, userId);
    const shouldAssignExisting =
      cleaned.length > 0 &&
      subjectGrades.length > 0 &&
      subjectGrades.every((grade) => grade.part_fk === null);
    const existingIds = new Set(existing.map((part) => part.id));
    const keptIds = new Set(
      cleaned.filter((part) => part.id).map((part) => part.id!)
    );

    logger.info(
      "Setting " +
        cleaned.length +
        " parts for subject=" +
        subjectId +
        " for user=" +
        userId
    );

    await deletePartsFromDb(
      existing.filter((part) => !keptIds.has(part.id)).map((part) => part.id),
      userId
    );

    await Promise.all(
      cleaned.map((part, index) => {
        const values = {
          name: part.name,
          weight: part.weight,
          sort_order: index,
          use_points: part.usePoints ?? false,
          max_points: part.usePoints ? part.maxPoints ?? null : null,
        };
        return part.id && existingIds.has(part.id)
          ? updatePartInDb({ id: part.id, ...values }, userId)
          : addPartToDb({ ...values, subject_fk: subjectId, userId });
      })
    );

    const saved = await getPartsBySubjectFromDb(subjectId, userId);
    if (shouldAssignExisting && saved.length > 0) {
      const targetOrder = cleaned.findIndex(
        (part) => part.inputIndex === assignExistingTo
      );
      const target =
        saved.find((part) => part.sort_order === targetOrder) ?? saved[0];
      const assigned = await assignUnassignedGradesToPartInDb(
        subjectId,
        target.id,
        userId
      );
      logger.info(
        "Assigned " +
          assigned +
          " existing grades to part=" +
          target.id +
          " for user=" +
          userId
      );
    }
    return saved;
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}
