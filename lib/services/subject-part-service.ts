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
import { getSubjectByIdFromDb } from "@/lib/repositories/subject-repo";
import { getUserId } from "@/lib/services/service-util";

export type SubjectPartInput = {
  id?: number | undefined;
  name: string;
  weight: number;
  usePoints?: boolean | undefined;
  maxPoints?: number | null | undefined;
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
  parts: SubjectPartInput[]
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
      .map((part) => ({ ...part, name: part.name.trim() }))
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
          !(part.weight > 0) ||
          (part.maxPoints !== null &&
            part.maxPoints !== undefined &&
            !(part.maxPoints > 0))
      )
    ) {
      const error: any = new Error("Part weights must be positive");
      error.code = "GC400";
      throw error;
    }

    const existing = await getPartsBySubjectFromDb(subjectId, userId);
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

    for (const [index, part] of cleaned.entries()) {
      if (part.id && existingIds.has(part.id)) {
        await updatePartInDb(
          {
            id: part.id,
            name: part.name,
            weight: part.weight,
            sort_order: index,
            use_points: part.usePoints ?? false,
            max_points: part.usePoints ? part.maxPoints ?? null : null,
          },
          userId
        );
      } else {
        await addPartToDb({
          name: part.name,
          weight: part.weight,
          sort_order: index,
          use_points: part.usePoints ?? false,
          max_points: part.usePoints ? part.maxPoints ?? null : null,
          subject_fk: subjectId,
          userId,
        });
      }
    }

    return await getPartsBySubjectFromDb(subjectId, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}
