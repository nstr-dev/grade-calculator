"use server";

import { db } from "@/db";
import { Gradebook, gradebooks } from "@/db/schema";
import { and, eq } from "drizzle-orm";

export async function getAllGradebooksFromDb(userId: string) {
  const result = await db
    .select()
    .from(gradebooks)
    .where(eq(gradebooks.userId, userId))
    .execute();

  return result;
}

export async function getGradebookByIdFromDb(id: number, userId: string) {
  const result = await db
    .select()
    .from(gradebooks)
    .where(and(eq(gradebooks.userId, userId), eq(gradebooks.id, id)))
    .execute();
  return result[0];
}

export async function getCurrentGradebookFromDb(userId: string) {
  const result = await db
    .select()
    .from(gradebooks)
    .where(and(eq(gradebooks.userId, userId), eq(gradebooks.selected, true)))
    .execute();
  return result[0];
}

export async function insertGradebookIntoDb(
  name: string,
  selected: boolean,
  userId: string
) {
  const result = await db
    .insert(gradebooks)
    .values({ name, userId, selected })
    .returning()
    .execute();
  return result[0];
}

export async function updateGradebookInDb(gradebook: Gradebook, userId: string) {
  const result = await db
    .update(gradebooks)
    .set(gradebook)
    .where(and(eq(gradebooks.userId, userId), eq(gradebooks.id, gradebook.id)))
    .returning()
    .execute();
  return result[0];
}

export async function deleteGradebookFromDb(id: number, userId: string) {
  const result = await db
    .delete(gradebooks)
    .where(
      and(
        eq(gradebooks.userId, userId),
        eq(gradebooks.id, id),
        eq(gradebooks.selected, false)
      )
    )
    .returning()
    .execute();
  return result[0];
}

export async function changeSelectedGradebookInDb(id: number, userId: string) {
  try {
    await db.transaction(async (db) => {
      await db
        .update(gradebooks)
        .set({ selected: false })
        .where(eq(gradebooks.userId, userId))
        .execute();
      const result = await db
        .update(gradebooks)
        .set({ selected: true })
        .where(and(eq(gradebooks.id, id), eq(gradebooks.userId, userId)))
        .execute();
      return result;
    });
    return true;
  } catch (e: any) {
    return false;
  }
}
