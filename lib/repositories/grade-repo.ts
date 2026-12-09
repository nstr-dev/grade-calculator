"use server";
import { db } from "@/db";
import {
  Grade,
  grades,
  GradeWithSubject,
  NewGrade,
  Subject,
  subjectParts,
  subjects,
} from "@/db/schema";
import { catchProblem } from "@/lib/problem";
import { getSubjectByName } from "@/lib/services/subject-service";
import { and, eq, isNull, notInArray, or } from "drizzle-orm";

export async function getAllGradesFromDb(
  userId: string,
  categoryId?: number | undefined,
): Promise<Grade[]> {
  if (categoryId) {
    const result = await db
      .select()
      .from(grades)
      .where(and(eq(grades.userId, userId), eq(grades.category_fk, categoryId)))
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
  categoryId?: number | undefined,
): Promise<GradeWithSubject[]> {
  if (categoryId) {
    const result = await db
      .select()
      .from(grades)
      .innerJoin(subjects, eq(grades.subject_fk, subjects.id))
      .leftJoin(subjectParts, eq(grades.part_fk, subjectParts.id))
      .where(and(eq(grades.userId, userId), eq(grades.category_fk, categoryId)))
      .execute();
    return result;
  } else {
    const result = await db
      .select()
      .from(grades)
      .innerJoin(subjects, eq(grades.subject_fk, subjects.id))
      .leftJoin(subjectParts, eq(grades.part_fk, subjectParts.id))
      .where(eq(grades.userId, userId))
      .execute();
    return result;
  }
}

export async function getGradesBySubjectFromDb(
  subject: string | number | Subject,
  userId: string,
  categoryId?: number | undefined,
): Promise<Grade[]> {
  if (typeof subject === "string") {
    const subjectId = catchProblem(await getSubjectByName(subject, categoryId));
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
  categoryId?: number | undefined,
): Promise<GradeWithSubject[]> {
  if (typeof subject === "string") {
    const subjectId = catchProblem(await getSubjectByName(subject, categoryId));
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

export async function assignGradesOutsidePartsToPartInDb(
  subjectId: number,
  leafPartIds: number[],
  partId: number,
  userId: string
): Promise<number> {
  const result = await db
    .update(grades)
    .set({ part_fk: partId })
    .where(
      and(
        eq(grades.subject_fk, subjectId),
        eq(grades.userId, userId),
        or(isNull(grades.part_fk), notInArray(grades.part_fk, leafPartIds))
      )
    )
    .returning({ id: grades.id })
    .execute();
  return result.length;
}

export async function moveGradesBetweenPartsInDb(
  fromPartId: number,
  toPartId: number,
  userId: string
): Promise<number> {
  const result = await db
    .update(grades)
    .set({ part_fk: toPartId })
    .where(and(eq(grades.part_fk, fromPartId), eq(grades.userId, userId)))
    .returning({ id: grades.id })
    .execute();
  return result.length;
}
