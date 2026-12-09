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
  SubjectPartInput,
} from "@/lib/services/subject-part-service";

import zlib from "zlib";

export type ExportablePart = {
  name: string | null;
  weight: number;
  usePoints?: boolean;
  maxPoints?: number | null;
  rounding?: number | null;
  children?: ExportablePart[];
};

export type ExportableData = {
  preferences: NewPreferences | undefined;
  grades: (NewGradeWithNewSubject & { partName?: string })[];
  subjects: (NewSubject & { parts?: ExportablePart[] })[];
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
      const ownParts = parts.filter((part) => part.subject_fk === subject.id);
      const toExportable = (part: SubjectPart): ExportablePart => {
        const children = ownParts.filter((child) => child.parent_fk === part.id);
        return {
          name: part.name,
          weight: part.weight,
          ...(part.use_points
            ? { usePoints: true, maxPoints: part.max_points }
            : {}),
          ...(part.rounding ? { rounding: part.rounding } : {}),
          ...(children.length > 0
            ? { children: children.map(toExportable) }
            : {}),
        };
      };
      const subjectParts = ownParts
        .filter((part) => part.parent_fk === null)
        .map(toExportable);
      return {
        name: subject.name,
        weight: subject.weight,
        ...(subject.rounding ? { rounding: subject.rounding } : {}),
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
    return {
      name: subject.name,
      weight: subject.weight,
      rounding: subject.rounding,
      parts: subject.parts,
    };
  });
  const nonUniqueSubjects = [...nonUniqueSubjectsFromSubjects];
  const uniqueSubjects = [...new Set(nonUniqueSubjects)];
  const subjectWithIds = await Promise.all(
    uniqueSubjects.map(async (iteratingSubject) => {
      const subject = {
        name: iteratingSubject.name,
        weight: iteratingSubject.weight,
        rounding: iteratingSubject.rounding ?? null,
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

function toPartInput(part: ExportablePart): SubjectPartInput {
  return {
    name: part.name,
    weight: part.weight,
    usePoints: part.usePoints,
    maxPoints: part.maxPoints,
    rounding: part.rounding,
  };
}

function existingToInputs(existing: SubjectPart[]): SubjectPartInput[] {
  const toInput = (part: SubjectPart): SubjectPartInput => ({
    id: part.id,
    name: part.name,
    weight: part.weight,
    usePoints: part.use_points,
    maxPoints: part.max_points,
    rounding: part.rounding,
  });
  return existing
    .filter((part) => part.parent_fk === null)
    .map((part) => ({
      ...toInput(part),
      children: existing
        .filter((child) => child.parent_fk === part.id)
        .map(toInput),
    }));
}

function mergeParts(
  current: SubjectPartInput[],
  imported: ExportablePart[]
): boolean {
  const lower = (name: string | null | undefined) => name?.toLowerCase() ?? "";
  const known = new Set(
    current
      .flatMap((part) => [part, ...(part.children ?? [])])
      .map((part) => lower(part.name))
      .filter(Boolean)
  );
  let changed = false;
  for (const part of imported) {
    const children = part.children ?? [];
    const match = current.find((entry) =>
      part.name
        ? lower(entry.name) === lower(part.name)
        : !entry.name &&
          (entry.children ?? []).some((child) =>
            children.some((other) => lower(other.name) === lower(child.name))
          )
    );
    const missingChildren = children.filter(
      (child) => child.name && !known.has(lower(child.name))
    );
    missingChildren.forEach((child) => known.add(lower(child.name)));
    if (match) {
      if (missingChildren.length > 0 && (match.children ?? []).length > 0) {
        match.children = [
          ...(match.children ?? []),
          ...missingChildren.map(toPartInput),
        ];
        changed = true;
      }
      continue;
    }
    if (part.name && known.has(lower(part.name))) continue;
    if (part.name) known.add(lower(part.name));
    if (children.length > 0 && missingChildren.length === 0) continue;
    current.push({
      ...toPartInput(part),
      children: missingChildren.map(toPartInput),
    });
    changed = true;
  }
  return changed;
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
    const inputs = existingToInputs(existing);
    if (mergeParts(inputs, parts)) {
      result =
        catchProblem(await setSubjectParts(subjectId, inputs)) ?? existing;
    }
  }
  return new Map(
    result
      .filter((part) => part.name)
      .map((part) => [part.name!.toLowerCase(), part.id])
  );
}
