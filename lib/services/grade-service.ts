"use server";
import {
  Grade,
  GradeWithSubject,
  NewGrade,
  Subject,
  SubjectCategory,
} from "@/db/schema";
import { logger } from "@/lib/logger";
import { Problem, catchProblem, getProblem } from "@/lib/problem";
import {
  addGradeToDb,
  deleteGradeByIdFromDb,
  deleteGradeFromDb,
  getAllGradesFromDb,
  getAllGradesWithSubjectFromDb,
  getGradesBySubjectFromDb,
  getGradesBySubjectWithSubjectFromDb,
  updateGradeInDb,
} from "@/lib/repositories/grade-repo";
import { getCategoryByIdFromDb, getCategoriesBySubjectFromDb } from "@/lib/repositories/subject-category-repo";
import {
  computeSubjectAverage,
  leafCategories,
  doesGradePass,
} from "@/lib/services/notAsyncLogic";
import { getPreferencesElseGetDefault } from "@/lib/services/preferences-service";
import { getUserId, setUserId } from "@/lib/services/service-util";
import {
  getAllSubjects,
  getSubjectByIdByNameBySubject,
} from "@/lib/services/subject-service";
import { Average, AverageWithSubject } from "@/types/types";

export async function getAllGrades(
  gradebookId?: number | undefined
): Promise<Grade[] | Problem> {
  try {
    const userId = await getUserId();
    logger.debug("Getting all grades for user=" + userId);
    return await getAllGradesFromDb(userId, gradebookId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getAllGradesWithSubject(
  gradebookId?: number | undefined
): Promise<GradeWithSubject[] | Problem> {
  try {
    const userId = await getUserId();
    logger.debug("Getting all grades with subjects for user=" + userId);
    return await getAllGradesWithSubjectFromDb(userId, gradebookId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getGradesBySubject(
  subject: string | number | Subject,
  gradebookId?: number | undefined
): Promise<Grade[] | Problem> {
  try {
    const userId = await getUserId();
    logger.debug(
      "Getting grades for subject=" + subject + " for user=" + userId
    );
    return await getGradesBySubjectFromDb(subject, userId, gradebookId);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getGradesBySubjectWithSubject(
  subject: string | number | Subject,
  gradebookId?: number | undefined
): Promise<GradeWithSubject[] | Problem> {
  try {
    const userId = await getUserId();
    if (typeof subject === "object") {
      logger.debug(
        "Getting grades with subjects for subject=" +
          subject.id +
          " for user=" +
          userId
      );
    } else {
      logger.debug(
        "Getting grades with subjects for subject=" +
          subject +
          " for user=" +
          userId
      );
    }
    return await getGradesBySubjectWithSubjectFromDb(
      subject,
      userId,
      gradebookId
    );
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

async function getSubjectCategoriesForAverage(
  subjectId: number | undefined,
  userId: string
): Promise<SubjectCategory[]> {
  if (!subjectId) return [];
  return await getCategoriesBySubjectFromDb(subjectId, userId);
}

export async function getGradeAverageWithSubjectBySubject(
  subject: string | number | Subject,
  gradebookId?: number | undefined
): Promise<AverageWithSubject | Problem> {
  try {
    const userId = await getUserId();
    logger.debug(
      "Getting grade average with subject for subject=" +
        (typeof subject === "object" ? subject.id : subject) +
        " for user=" +
        userId
    );
    const grades = await getGradesBySubjectWithSubjectFromDb(
      subject,
      userId,
      gradebookId
    );
    const resolvedSubject: Subject =
      grades[0]?.subjects ??
      catchProblem(await getSubjectByIdByNameBySubject(subject, gradebookId));
    const categories = await getSubjectCategoriesForAverage(resolvedSubject?.id, userId);
    const result = computeSubjectAverage(
      grades.map((grade) => grade.grades),
      categories,
      resolvedSubject?.rounding
    );
    const categoryCount = leafCategories(categories).length;
    if (!result) return { subject: resolvedSubject, categoryCount };
    return {
      categoryCount,
      average: {
        ...result,
        subjectId: resolvedSubject.id,
        passing: doesGradePass(
          result.gradeAverage!,
          catchProblem(await getPreferencesElseGetDefault()).preferences
        ),
      },
      subject: resolvedSubject,
    };
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getGradeAverageBySubject(
  subject: string | number | Subject,
  gradebookId?: number | undefined
): Promise<Average | Problem> {
  try {
    const userId = await getUserId();
    logger.debug(
      "Getting grade average for subject=" +
        (typeof subject === "object" ? subject.id : subject) +
        " for user=" +
        userId
    );
    const grades = await getGradesBySubjectFromDb(subject, userId, gradebookId);
    const resolvedSubject: Subject | undefined =
      typeof subject === "object"
        ? subject
        : catchProblem(await getSubjectByIdByNameBySubject(subject, gradebookId));
    const subjectId = (resolvedSubject?.id ?? grades[0]?.subject_fk)!;
    const categories = await getSubjectCategoriesForAverage(subjectId, userId);
    const result = computeSubjectAverage(
      grades,
      categories,
      resolvedSubject?.rounding
    );
    if (!result) {
      return {
        subjectId,
        gradeAverage: undefined,
        gradeAmount: 0,
        gradeWeightedAmount: 0,
        gradeSum: 0,
        gradeWeightedSum: 0,
        passing: undefined,
        categoryAverages: undefined,
      };
    }
    return {
      ...result,
      subjectId,
      passing: doesGradePass(
        result.gradeAverage!,
        catchProblem(await getPreferencesElseGetDefault()).preferences
      ),
    };
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getAllGradeAverages(
  gradebookId?: number | undefined
): Promise<Average[] | Problem> {
  try {
    const subjects: Subject[] = catchProblem(await getAllSubjects(gradebookId));
    const average = async () => {
      let promises = subjects.map((subject) =>
        getGradeAverageBySubject(subject, gradebookId)
      );
      let resolved: (Average | Problem)[] = await Promise.all(promises);
      let averages: Average[] = resolved.map((res) => {
        return catchProblem(res);
      });
      return averages;
    };

    logger.debug("Getting all grade averages for gradebook=" + gradebookId);

    return average();
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

export async function getAllGradeAveragesWithSubject(
  gradebookId?: number | undefined
): Promise<AverageWithSubject[] | Problem> {
  try {
    const subjects: Subject[] = catchProblem(await getAllSubjects(gradebookId));
    const average = async () => {
      let promises = subjects.map((subject) =>
        getGradeAverageWithSubjectBySubject(subject, gradebookId)
      );
      let resolved: (AverageWithSubject | Problem)[] = await Promise.all(
        promises
      );
      let averages: AverageWithSubject[] = resolved.map((res) => {
        return catchProblem(res);
      });
      return averages;
    };

    logger.debug(
      "Getting all grade averages with subjects for gradebook=" + gradebookId
    );

    return average();
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
    }) satisfies Problem;
  }
}

async function assertCategoryMatchesSubject(
  categoryId: number | null | undefined,
  subjectId: number | null | undefined,
  userId: string
) {
  if (categoryId === null || categoryId === undefined) return;
  const category = await getCategoryByIdFromDb(categoryId, userId);
  if (!category || category.subject_fk !== subjectId) {
    const error: any = new Error("Category does not belong to this subject");
    error.code = "GC400";
    throw error;
  }
}

export async function addGrade(newGrade: NewGrade): Promise<number | Problem> {
  try {
    const userId = await getUserId();
    newGrade = await setUserId(newGrade);
    await assertCategoryMatchesSubject(
      newGrade.category_fk,
      newGrade.subject_fk,
      userId
    );
    logger.info(
      "Adding grade=" +
        newGrade.value +
        " in subject=" +
        newGrade.subject_fk +
        " for user=" +
        userId
    );
    return await addGradeToDb(newGrade);
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
      e: JSON.stringify(e),
    }) satisfies Problem;
  }
}

export async function deleteGradeByGrade(
  grade: Grade
): Promise<number | Problem> {
  try {
    const userId = await getUserId();
    logger.info("Deleting grade=" + grade.id + " for user=" + userId);
    return catchProblem(await deleteGradeFromDb(grade, userId));
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
      e: JSON.stringify(e),
    }) satisfies Problem;
  }
}

export async function deleteGradeById(
  gradeId: number
): Promise<number | Problem> {
  try {
    const userId = await getUserId();
    logger.info("Deleting grade by id=" + gradeId + " for user=" + userId);
    return catchProblem(await deleteGradeByIdFromDb(gradeId, userId));
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
      e: JSON.stringify(e),
    }) satisfies Problem;
  }
}

export async function updateGrade(grade: Grade): Promise<number | Problem> {
  try {
    const userId = await getUserId();
    await assertCategoryMatchesSubject(grade.category_fk, grade.subject_fk, userId);
    logger.info("Updating grade=" + grade.id + " for user=" + userId);
    return catchProblem(await updateGradeInDb(grade, userId));
  } catch (e: any) {
    return getProblem({
      errorMessage: e.message,
      errorCode: e.code,
      detail: e.detail,
      e: JSON.stringify(e),
    }) satisfies Problem;
  }
}
