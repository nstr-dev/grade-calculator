"use server";
import { db } from "@/db";
import { NewSubjectCategory, SubjectCategory, subjectCategories } from "@/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";

export async function getCategoriesBySubjectFromDb(
  subjectId: number,
  userId: string
): Promise<SubjectCategory[]> {
  return await db
    .select()
    .from(subjectCategories)
    .where(
      and(
        eq(subjectCategories.subject_fk, subjectId),
        eq(subjectCategories.userId, userId)
      )
    )
    .orderBy(asc(subjectCategories.sort_order), asc(subjectCategories.id))
    .execute();
}

export async function getCategoriesBySubjectsFromDb(
  subjectIds: number[],
  userId: string
): Promise<SubjectCategory[]> {
  if (subjectIds.length === 0) return [];
  return await db
    .select()
    .from(subjectCategories)
    .where(
      and(
        inArray(subjectCategories.subject_fk, subjectIds),
        eq(subjectCategories.userId, userId)
      )
    )
    .orderBy(asc(subjectCategories.sort_order), asc(subjectCategories.id))
    .execute();
}

export async function getCategoryByIdFromDb(
  categoryId: number,
  userId: string
): Promise<SubjectCategory | undefined> {
  const result = await db
    .select()
    .from(subjectCategories)
    .where(and(eq(subjectCategories.id, categoryId), eq(subjectCategories.userId, userId)))
    .execute();
  return result[0];
}

export async function addCategoryToDb(newCategory: NewSubjectCategory): Promise<number> {
  const result = await db
    .insert(subjectCategories)
    .values(newCategory)
    .returning()
    .execute();
  return result[0].id;
}

export async function updateCategoryInDb(
  category: Pick<
    SubjectCategory,
    | "id"
    | "name"
    | "weight"
    | "sort_order"
    | "use_points"
    | "max_points"
    | "rounding"
    | "parent_fk"
  >,
  userId: string
): Promise<number> {
  const result = await db
    .update(subjectCategories)
    .set({
      name: category.name,
      weight: category.weight,
      sort_order: category.sort_order,
      use_points: category.use_points,
      max_points: category.max_points,
      rounding: category.rounding,
      parent_fk: category.parent_fk,
    })
    .where(and(eq(subjectCategories.id, category.id), eq(subjectCategories.userId, userId)))
    .returning()
    .execute();
  return result[0].id;
}

export async function deleteCategoriesFromDb(
  categoryIds: number[],
  userId: string
): Promise<void> {
  if (categoryIds.length === 0) return;
  await db
    .delete(subjectCategories)
    .where(
      and(inArray(subjectCategories.id, categoryIds), eq(subjectCategories.userId, userId))
    )
    .execute();
}
