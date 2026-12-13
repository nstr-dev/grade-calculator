"use server";
import { SubjectCategory } from "@/db/schema";
import { logger } from "@/lib/logger";
import { Problem, getProblem } from "@/lib/problem";
import {
  addCategoryToDb,
  deleteCategoriesFromDb,
  getCategoriesBySubjectFromDb,
  getCategoriesBySubjectsFromDb,
  updateCategoryInDb,
} from "@/lib/repositories/subject-category-repo";
import {
  assignGradesOutsideCategoriesToCategoryInDb,
  moveGradesBetweenCategoriesInDb,
} from "@/lib/repositories/grade-repo";
import { getSubjectByIdFromDb } from "@/lib/repositories/subject-repo";
import { getUserId } from "@/lib/services/service-util";

export type SubjectCategoryInput = {
  id?: number;
  name: string | null;
  weight: number;
  usePoints?: boolean;
  maxPoints?: number | null;
  rounding?: number | null;
  children?: SubjectCategoryInput[];
  moveGradesTo?: number;
};

type CleanedCategory = Omit<SubjectCategoryInput, "children"> & {
  children: CleanedCategory[];
};

function cleanCategories(categories: SubjectCategoryInput[], depth = 0): CleanedCategory[] {
  return categories
    .map((category) => ({
      ...category,
      name: category.name?.trim() ?? "",
      children: depth === 0 ? cleanCategories(category.children ?? [], 1) : [],
    }))
    .filter((category) => category.name.length > 0 || category.children.length > 0);
}

function invalidError(message: string) {
  const error: any = new Error(message);
  error.code = "GC400";
  return error;
}

function isInvalidCategory(category: CleanedCategory) {
  return (
    !Number.isFinite(category.weight) ||
    category.weight <= 0 ||
    (category.maxPoints !== null &&
      category.maxPoints !== undefined &&
      (!Number.isFinite(category.maxPoints) || category.maxPoints <= 0)) ||
    (category.rounding !== null &&
      category.rounding !== undefined &&
      (!Number.isFinite(category.rounding) || category.rounding <= 0))
  );
}

export async function getCategoriesBySubject(
  subjectId: number
): Promise<SubjectCategory[] | Problem> {
  try {
    const userId = await getUserId();
    logger.debug(
      "Getting categories for subject=" + subjectId + " for user=" + userId
    );
    return await getCategoriesBySubjectFromDb(subjectId, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getCategoriesBySubjects(
  subjectIds: number[]
): Promise<SubjectCategory[] | Problem> {
  try {
    const userId = await getUserId();
    return await getCategoriesBySubjectsFromDb(subjectIds, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function setSubjectCategories(
  subjectId: number,
  categories: SubjectCategoryInput[],
  assignExistingTo = 0
): Promise<SubjectCategory[] | Problem> {
  try {
    const userId = await getUserId();
    const subject = await getSubjectByIdFromDb(subjectId, userId);
    if (!subject) {
      const error: any = new Error("Subject not found");
      error.code = "GC404";
      throw error;
    }

    const cleaned = cleanCategories(categories);
    const flat = cleaned.flatMap((category) => [category, ...category.children]);
    const names = flat
      .map((category) => category.name?.toLowerCase() ?? "")
      .filter((name) => name !== "");
    if (new Set(names).size !== names.length)
      throw invalidError("Duplicate category names");
    if (flat.some(isInvalidCategory))
      throw invalidError("Category weights must be positive");
    const leaves = cleaned.flatMap((category) =>
      category.children.length > 0 ? category.children : [category]
    );

    const existing = await getCategoriesBySubjectFromDb(subjectId, userId);
    const existingIds = new Set(existing.map((category) => category.id));
    const keptIds = new Set(
      flat.filter((category) => category.id).map((category) => category.id!)
    );

    logger.info(
      "Setting " +
        flat.length +
        " categories for subject=" +
        subjectId +
        " for user=" +
        userId
    );

    await deleteCategoriesFromDb(
      existing.filter((category) => !keptIds.has(category.id)).map((category) => category.id),
      userId
    );

    const saveCategory = async (
      category: CleanedCategory,
      index: number,
      parentId: number | null
    ) => {
      const isLeaf = category.children.length === 0;
      const values = {
        name: category.name || null,
        weight: category.weight,
        sort_order: index,
        use_points: isLeaf && (category.usePoints ?? false),
        max_points: isLeaf && category.usePoints ? category.maxPoints ?? null : null,
        rounding: category.rounding ?? null,
        parent_fk: parentId,
      };
      return category.id && existingIds.has(category.id)
        ? updateCategoryInDb({ id: category.id, ...values }, userId)
        : addCategoryToDb({ ...values, subject_fk: subjectId, userId });
    };

    const leafIds = new Map<CleanedCategory, number>();
    await Promise.all(
      cleaned.map(async (category, index) => {
        const id = await saveCategory(category, index, null);
        if (category.children.length === 0) {
          leafIds.set(category, id);
          return;
        }
        const childIds = await Promise.all(
          category.children.map((child, childIndex) =>
            saveCategory(child, childIndex, id)
          )
        );
        category.children.forEach((child, childIndex) =>
          leafIds.set(child, childIds[childIndex])
        );
        await moveGradesBetweenCategoriesInDb(
          id,
          childIds[category.moveGradesTo ?? 0] ?? childIds[0],
          userId
        );
      })
    );

    const saved = await getCategoriesBySubjectFromDb(subjectId, userId);
    if (leaves.length > 0) {
      const target = leaves[assignExistingTo] ?? leaves[0];
      const targetId = leafIds.get(target)!;
      const assigned = await assignGradesOutsideCategoriesToCategoryInDb(
        subjectId,
        [...leafIds.values()],
        targetId,
        userId
      );
      logger.info(
        "Assigned " +
          assigned +
          " existing grades to category=" +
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
