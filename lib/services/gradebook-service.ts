"use server";

import { Gradebook } from "@/db/schema";
import { logger } from "@/lib/logger";
import { Problem, getProblem } from "@/lib/problem";
import {
  changeSelectedGradebookInDb,
  deleteGradebookFromDb,
  getAllGradebooksFromDb,
  getGradebookByIdFromDb,
  getCurrentGradebookFromDb,
  insertGradebookIntoDb,
  updateGradebookInDb,
} from "@/lib/repositories/gradebook-repo";
import { getUserId } from "@/lib/services/service-util";

export async function getAllGradebooks(): Promise<Gradebook[] | Problem> {
  try {
    const userId = await getUserId();
    logger.debug("Getting all gradebooks for user=" + userId);
    return await getAllGradebooksFromDb(userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getGradebookById(id: number): Promise<Gradebook | Problem> {
  try {
    const userId = await getUserId();
    logger.debug("Getting gradebook by id=" + id + " for user=" + userId);
    return await getGradebookByIdFromDb(id, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getCurrentGradebook(): Promise<Gradebook | Problem> {
  try {
    const userId = await getUserId();
    logger.debug("Getting currently selected gradebook for user=" + userId);
    return await getCurrentGradebookFromDb(userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getCurrentGradebookElseInsert(): Promise<
  Gradebook | Problem
> {
  try {
    const userId = await getUserId();
    const current = await getCurrentGradebookFromDb(userId);
    if (current) {
      logger.debug(
        "Returning current gradebook=" + current.id + " for user=" + userId
      );
      return current;
    }
    logger.info("Inserting default gradebook for user: " + userId);
    return await insertGradebookIntoDb("Default", true, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function insertGradebook(
  name: string,
  selected: boolean = false
): Promise<Gradebook | Problem> {
  try {
    const userId = await getUserId();
    logger.info(
      "Inserting gradebook=" +
        name +
        " with selected=" +
        selected +
        " for user=" +
        userId
    );
    return await insertGradebookIntoDb(name, selected, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function updateGradebook(
  gradebook: Gradebook
): Promise<Gradebook | Problem> {
  try {
    const userId = await getUserId();
    logger.info("Updating gradebook=" + gradebook.id + " for user=" + userId);
    return await updateGradebookInDb(gradebook, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function deleteGradebook(id: number): Promise<Gradebook | Problem> {
  try {
    const userId = await getUserId();
    logger.info("Deleting gradebook by id=" + id + " for user=" + userId);
    return await deleteGradebookFromDb(id, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function selectGradebook(id: number): Promise<boolean | Problem> {
  try {
    const userId = await getUserId();
    logger.debug("Selecting gradebook by id=" + id + " for user=" + userId);
    return await changeSelectedGradebookInDb(id, userId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}
