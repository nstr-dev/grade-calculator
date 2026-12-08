"use server";

import {
  GradeWithSubject,
  NewGradeWithNewSubject,
  NewPreferences,
  NewSubject,
  Preferences,
  Subject,
  SubjectPart,
} from "@/db/schema";
import { logger } from "@/lib/logger";
import { catchProblem } from "@/lib/problem";
import { insertArchivedata } from "@/lib/services/archive-service";
import {
  addGrade,
  getAllGradesWithSubject,
} from "@/lib/services/grade-service";
import {
  getPreferences,
  savePreferences,
} from "@/lib/services/preferences-service";
import {
  addSubject,
  getAllSubjects,
  getSubjectIdElseAdd,
} from "@/lib/services/subject-service";

import {
  getPartsBySubject,
  getPartsBySubjects,
  setSubjectParts,
} from "@/lib/services/subject-part-service";

import zlib from "zlib";

export type ExportablePart = {
  name: string;
  weight: number;
  usePoints?: boolean | undefined;
  maxPoints?: number | null | undefined;
};

export type ExportableData = {
  preferences: NewPreferences | undefined;
  grades: (NewGradeWithNewSubject & { partName?: string | undefined })[];
  subjects: (NewSubject & { parts?: ExportablePart[] | undefined })[];
  category: string;
};

export async function prepareDataForExport(
  categoryName: string,
  categoryId?: number | undefined
): Promise<ExportableData> {
  const preferences: Preferences = catchProblem(await getPreferences())[0];
  const grades: GradeWithSubject[] = catchProblem(
    await getAllGradesWithSubject(categoryId)
  );
  const subjects: Subject[] = catchProblem(await getAllSubjects(categoryId));
  const parts: SubjectPart[] =
    catchProblem(
      await getPartsBySubjects(subjects.map((subject) => subject.id))
    ) ?? [];
  const partNameById = new Map(parts.map((part) => [part.id, part.name]));

  const strippedPreferences = (): NewPreferences | undefined => {
    if (preferences)
      return {
        passingGrade: preferences.passingGrade,
        minimumGrade: preferences.minimumGrade,
        maximumGrade: preferences.maximumGrade,
        gradeDecimals: preferences.gradeDecimals,
        newEntitySheetShouldStayOpen: preferences.newEntitySheetShouldStayOpen,
        passingInverse: preferences.passingInverse,
      };

    return undefined;
  };

  const strippedGrades: ExportableData["grades"] = grades.map((grade) => {
    const partName =
      grade.grades.part_fk !== null
        ? partNameById.get(grade.grades.part_fk)
        : undefined;
    return {
      grades: {
        value: grade.grades.value,
        weight: grade.grades.weight,
        date: grade.grades.date,
        description: grade.grades.description,
      },
      subjects: {
        name: grade.subjects.name,
      },
      ...(partName ? { partName } : {}),
    };
  });

  const strippedSubjects: ExportableData["subjects"] = subjects.map(
    (subject) => {
      const subjectParts = parts
        .filter((part) => part.subject_fk === subject.id)
        .map((part) => ({
          name: part.name,
          weight: part.weight,
          ...(part.use_points
            ? { usePoints: true, maxPoints: part.max_points }
            : {}),
        }));
      return {
        name: subject.name,
        weight: subject.weight,
        ...(subjectParts.length > 0 ? { parts: subjectParts } : {}),
      };
    }
  );

  const exportableData = {
    preferences: strippedPreferences(),
    grades: strippedGrades,
    subjects: strippedSubjects,
    category: categoryName,
  };
  return exportableData;
}

export async function archiveCategory(data: ExportableData): Promise<string> {
  zlib.gzip(JSON.stringify(data), async (err, buffer) => {
    if (!err) {
      let result = buffer.toString("base64");
      await insertArchivedata(result, data.category);
    } else {
      logger.error(err);
    }
  });
  return "Category archived";
}

export async function unarchiveCategory(data: string): Promise<ExportableData> {
  let decodedData = Buffer.from(data, "base64");
  let result = zlib.gunzipSync(new Uint8Array(decodedData));
  return JSON.parse(result.toString());
}

export async function importData(
  data: ExportableData,
  purge: boolean,
  categoryId?: number | undefined
) {
  if (data.preferences) savePreferences(data.preferences);
  const nonUniqueSubjectsFromSubjects = data.subjects.map((subject) => {
    return { name: subject.name, weight: subject.weight, parts: subject.parts };
  });
  const nonUniqueSubjects = [...nonUniqueSubjectsFromSubjects];
  const uniqueSubjects = [...new Set(nonUniqueSubjects)];
  const subjectWithIds = await Promise.all(
    uniqueSubjects.map(async (iteratingSubject) => {
      const subject = {
        name: iteratingSubject.name,
        weight: iteratingSubject.weight,
        category_fk: categoryId,
      };
      const id: number | undefined = purge
        ? catchProblem(await addSubject(subject))
        : catchProblem(await getSubjectIdElseAdd(subject));
      const partIds = await importSubjectParts(id, iteratingSubject.parts);
      return { name: subject.name, id, partIds };
    })
  );

  let results = data.grades.forEach(async (grade) => {
    let resultingSubject = subjectWithIds.find(
      (subject) => subject.name === grade.subjects.name
    );
    grade.grades.subject_fk = resultingSubject?.id;
    grade.grades.part_fk = grade.partName
      ? resultingSubject?.partIds.get(grade.partName.toLowerCase()) ?? null
      : null;
    grade.grades.category_fk = categoryId;
    grade.grades.date = new Date(grade.grades.date || Date.now());
    let result = catchProblem(await addGrade(grade.grades));
    return result;
  });
  return results;
}

async function importSubjectParts(
  subjectId: number | undefined,
  parts: ExportablePart[] | undefined
): Promise<Map<string, number>> {
  if (!subjectId) return new Map();
  const existing: SubjectPart[] =
    catchProblem(await getPartsBySubject(subjectId)) ?? [];
  let result = existing;
  if (parts && parts.length > 0) {
    const known = new Set(existing.map((part) => part.name.toLowerCase()));
    const missing = parts.filter((part) => !known.has(part.name.toLowerCase()));
    if (missing.length > 0) {
      result =
        catchProblem(
          await setSubjectParts(subjectId, [
            ...existing.map((part) => ({
              id: part.id,
              name: part.name,
              weight: part.weight,
              usePoints: part.use_points,
              maxPoints: part.max_points,
            })),
            ...missing,
          ])
        ) ?? existing;
    }
  }
  return new Map(result.map((part) => [part.name.toLowerCase(), part.id]));
}
