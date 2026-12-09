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
  assignGradesOutsidePartsToPartInDb,
  moveGradesBetweenPartsInDb,
} from "@/lib/repositories/grade-repo";
import { getSubjectByIdFromDb } from "@/lib/repositories/subject-repo";
import { getUserId } from "@/lib/services/service-util";

export type SubjectPartInput = {
  id?: number;
  name: string | null;
  weight: number;
  usePoints?: boolean;
  maxPoints?: number | null;
  rounding?: number | null;
  children?: SubjectPartInput[];
  moveGradesTo?: number;
};

type CleanedPart = Omit<SubjectPartInput, "children"> & {
  children: CleanedPart[];
};

function cleanParts(parts: SubjectPartInput[], depth = 0): CleanedPart[] {
  return parts
    .map((part) => ({
      ...part,
      name: part.name?.trim() ?? "",
      children: depth === 0 ? cleanParts(part.children ?? [], 1) : [],
    }))
    .filter((part) => part.name.length > 0 || part.children.length > 0);
}

function invalidError(message: string) {
  const error: any = new Error(message);
  error.code = "GC400";
  return error;
}

function isInvalidPart(part: CleanedPart) {
  return (
    !Number.isFinite(part.weight) ||
    part.weight <= 0 ||
    (part.maxPoints !== null &&
      part.maxPoints !== undefined &&
      (!Number.isFinite(part.maxPoints) || part.maxPoints <= 0)) ||
    (part.rounding !== null &&
      part.rounding !== undefined &&
      (!Number.isFinite(part.rounding) || part.rounding <= 0))
  );
}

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

    const cleaned = cleanParts(parts);
    const flat = cleaned.flatMap((part) => [part, ...part.children]);
    const names = flat
      .map((part) => part.name?.toLowerCase() ?? "")
      .filter((name) => name !== "");
    if (new Set(names).size !== names.length)
      throw invalidError("Duplicate part names");
    if (flat.some(isInvalidPart))
      throw invalidError("Part weights must be positive");
    const leaves = cleaned.flatMap((part) =>
      part.children.length > 0 ? part.children : [part]
    );

    const existing = await getPartsBySubjectFromDb(subjectId, userId);
    const existingIds = new Set(existing.map((part) => part.id));
    const keptIds = new Set(
      flat.filter((part) => part.id).map((part) => part.id!)
    );

    logger.info(
      "Setting " +
        flat.length +
        " parts for subject=" +
        subjectId +
        " for user=" +
        userId
    );

    await deletePartsFromDb(
      existing.filter((part) => !keptIds.has(part.id)).map((part) => part.id),
      userId
    );

    const savePart = async (
      part: CleanedPart,
      index: number,
      parentId: number | null
    ) => {
      const isLeaf = part.children.length === 0;
      const values = {
        name: part.name || null,
        weight: part.weight,
        sort_order: index,
        use_points: isLeaf && (part.usePoints ?? false),
        max_points: isLeaf && part.usePoints ? part.maxPoints ?? null : null,
        rounding: part.rounding ?? null,
        parent_fk: parentId,
      };
      return part.id && existingIds.has(part.id)
        ? updatePartInDb({ id: part.id, ...values }, userId)
        : addPartToDb({ ...values, subject_fk: subjectId, userId });
    };

    const leafIds = new Map<CleanedPart, number>();
    await Promise.all(
      cleaned.map(async (part, index) => {
        const id = await savePart(part, index, null);
        if (part.children.length === 0) {
          leafIds.set(part, id);
          return;
        }
        const childIds = await Promise.all(
          part.children.map((child, childIndex) =>
            savePart(child, childIndex, id)
          )
        );
        part.children.forEach((child, childIndex) =>
          leafIds.set(child, childIds[childIndex])
        );
        await moveGradesBetweenPartsInDb(
          id,
          childIds[part.moveGradesTo ?? 0] ?? childIds[0],
          userId
        );
      })
    );

    const saved = await getPartsBySubjectFromDb(subjectId, userId);
    if (leaves.length > 0) {
      const target = leaves[assignExistingTo] ?? leaves[0];
      const targetId = leafIds.get(target)!;
      const assigned = await assignGradesOutsidePartsToPartInDb(
        subjectId,
        [...leafIds.values()],
        targetId,
        userId
      );
      logger.info(
        "Assigned " +
          assigned +
          " existing grades to part=" +
          targetId +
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
