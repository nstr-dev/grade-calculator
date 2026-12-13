"use server";
import { db } from "@/db";
import {
  Grade,
  grades,
  GradeWithSubject,
  NewGrade,
  Subject,
  subjectCategories,
  subjects,
} from "@/db/schema";
import { catchProblem } from "@/lib/problem";
import { getSubjectByName } from "@/lib/services/subject-service";
import { and, eq, isNull, notInArray, or } from "drizzle-orm";

export async function getAllGradesFromDb(
  userId: string,
  gradebookId?: number | undefined,
): Promise<Grade[]> {
  if (gradebookId) {
    const result = await db
      .select()
      .from(grades)
      .where(and(eq(grades.userId, userId), eq(grades.gradebook_fk, gradebookId)))
      .execute();
    return result;
  } else {
    const result = await db
      .select()
      .from(grades)
      .where(eq(grades.userId, userId))
      .execute();
    return result;
  }
}

export async function getAllGradesWithSubjectFromDb(
  userId: string,
  gradebookId?: number | undefined,
): Promise<GradeWithSubject[]> {
  if (gradebookId) {
    const result = await db
      .select()
      .from(grades)
      .innerJoin(subjects, eq(grades.subject_fk, subjects.id))
      .leftJoin(subjectCategories, eq(grades.category_fk, subjectCategories.id))
      .where(and(eq(grades.userId, userId), eq(grades.gradebook_fk, gradebookId)))
      .execute();
    return result;
  } else {
    const result = await db
      .select()
      .from(grades)
      .innerJoin(subjects, eq(grades.subject_fk, subjects.id))
      .leftJoin(subjectCategories, eq(grades.category_fk, subjectCategories.id))
      .where(eq(grades.userId, userId))
      .execute();
    return result;
  }
}

export async function getGradesBySubjectFromDb(
  subject: string | number | Subject,
  userId: string,
  gradebookId?: number | undefined,
): Promise<Grade[]> {
  if (typeof subject === "string") {
    const subjectId = catchProblem(await getSubjectByName(subject, gradebookId));
    const result = await db
      .select()
      .from(grades)
      .where(and(eq(grades.subject_fk, subjectId), eq(grades.userId, userId)))
      .execute();
    return result;
  }
  if (typeof subject === "number") {
    const result = await db
      .select()
      .from(grades)
      .where(and(eq(grades.subject_fk, subject), eq(grades.userId, userId)))
      .execute();
    return result;
  }
  const result = await db
    .select()
    .from(grades)
    .where(and(eq(grades.subject_fk, subject.id), eq(grades.userId, userId)))
    .execute();
  return result;
}

export async function getGradesBySubjectWithSubjectFromDb(
  subject: string | number | Subject,
  userId: string,
  gradebookId?: number | undefined,
): Promise<GradeWithSubject[]> {
  if (typeof subject === "string") {
    const subjectId = catchProblem(await getSubjectByName(subject, gradebookId));
    const result = await db
      .select()
      .from(grades)
      .innerJoin(subjects, eq(grades.subject_fk, subjects.id))
      .where(and(eq(grades.subject_fk, subjectId), eq(grades.userId, userId)))
      .execute();
    return result;
  }
  if (typeof subject === "number") {
    const result = await db
      .select()
      .from(grades)
      .innerJoin(subjects, eq(grades.subject_fk, subjects.id))
      .where(and(eq(grades.subject_fk, subject), eq(grades.userId, userId)))
      .execute();
    return result;
  }
  const result = await db
    .select()
    .from(grades)
    .innerJoin(subjects, eq(grades.subject_fk, subjects.id))
    .where(and(eq(grades.subject_fk, subject.id), eq(grades.userId, userId)))
    .execute();
  return result;
}

export async function addGradeToDb(newGrade: NewGrade): Promise<number> {
  const result = await db.insert(grades).values(newGrade).returning().execute();
  return result[0].id;
}

export async function deleteGradeFromDb(
  grade: Grade,
  userId: string,
): Promise<number> {
  const result = await db
    .delete(grades)
    .where(and(eq(grades.id, grade.id), eq(grades.userId, userId)))
    .returning()
    .execute();

  return (result[0].value || 0) as number;
}

export async function deleteGradeByIdFromDb(
  gradeId: number,
  userId: string,
): Promise<number> {
  const result = await db
    .delete(grades)
    .where(and(eq(grades.id, gradeId), eq(grades.userId, userId)))
    .returning()
    .execute();

  return (result[0].value || 0) as number;
}

export async function updateGradeInDb(
  grade: Grade,
  userId: string,
): Promise<number> {
  const result = await db
    .update(grades)
    .set(grade)
    .where(and(eq(grades.id, grade.id), eq(grades.userId, userId)))
    .returning()
    .execute();

  return (result[0].value || 0) as number;
}

export async function assignGradesOutsideCategoriesToCategoryInDb(
  subjectId: number,
  leafCategoryIds: number[],
  categoryId: number,
  userId: string
): Promise<number> {
  const result = await db
    .update(grades)
    .set({ category_fk: categoryId })
    .where(
      and(
        eq(grades.subject_fk, subjectId),
        eq(grades.userId, userId),
        or(isNull(grades.category_fk), notInArray(grades.category_fk, leafCategoryIds))
      )
    )
    .returning({ id: grades.id })
    .execute();
  return result.length;
}

export async function moveGradesBetweenCategoriesInDb(
  fromCategoryId: number,
  toCategoryId: number,
  userId: string
): Promise<number> {
  const result = await db
    .update(grades)
    .set({ category_fk: toCategoryId })
    .where(and(eq(grades.category_fk, fromCategoryId), eq(grades.userId, userId)))
    .returning({ id: grades.id })
    .execute();
  return result.length;
}
