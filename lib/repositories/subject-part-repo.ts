"use server";
import { db } from "@/db";
import { NewSubjectPart, SubjectPart, subjectParts } from "@/db/schema";
import { and, asc, eq, inArray } from "drizzle-orm";

export async function getPartsBySubjectFromDb(
  subjectId: number,
  userId: string
): Promise<SubjectPart[]> {
  return await db
    .select()
    .from(subjectParts)
    .where(
      and(
        eq(subjectParts.subject_fk, subjectId),
        eq(subjectParts.userId, userId)
      )
    )
    .orderBy(asc(subjectParts.sort_order), asc(subjectParts.id))
    .execute();
}

export async function getPartsBySubjectsFromDb(
  subjectIds: number[],
  userId: string
): Promise<SubjectPart[]> {
  if (subjectIds.length === 0) return [];
  return await db
    .select()
    .from(subjectParts)
    .where(
      and(
        inArray(subjectParts.subject_fk, subjectIds),
        eq(subjectParts.userId, userId)
      )
    )
    .orderBy(asc(subjectParts.sort_order), asc(subjectParts.id))
    .execute();
}

export async function getPartByIdFromDb(
  partId: number,
  userId: string
): Promise<SubjectPart | undefined> {
  const result = await db
    .select()
    .from(subjectParts)
    .where(and(eq(subjectParts.id, partId), eq(subjectParts.userId, userId)))
    .execute();
  return result[0];
}

export async function addPartToDb(newPart: NewSubjectPart): Promise<number> {
  const result = await db
    .insert(subjectParts)
    .values(newPart)
    .returning()
    .execute();
  return result[0].id;
}

export async function updatePartInDb(
  part: Pick<
    SubjectPart,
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
    .update(subjectParts)
    .set({
      name: part.name,
      weight: part.weight,
      sort_order: part.sort_order,
      use_points: part.use_points,
      max_points: part.max_points,
      rounding: part.rounding,
      parent_fk: part.parent_fk,
    })
    .where(and(eq(subjectParts.id, part.id), eq(subjectParts.userId, userId)))
    .returning()
    .execute();
  return result[0].id;
}

export async function deletePartsFromDb(
  partIds: number[],
  userId: string
): Promise<void> {
  if (partIds.length === 0) return;
  await db
    .delete(subjectParts)
    .where(
      and(inArray(subjectParts.id, partIds), eq(subjectParts.userId, userId))
    )
    .execute();
}
