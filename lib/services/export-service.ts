"use server";

import {
  GradeWithSubject,
  NewGradeWithNewSubject,
  NewPreferences,
  NewSubject,
  Preferences,
  Subject,
  SubjectCategory,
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
  getCategoriesBySubject,
  getCategoriesBySubjects,
  setSubjectCategories,
  SubjectCategoryInput,
} from "@/lib/services/subject-category-service";

import zlib from "zlib";

export type ExportableCategory = {
  name: string | null;
  weight: number;
  usePoints?: boolean;
  maxPoints?: number | null;
  rounding?: number | null;
  children?: ExportableCategory[];
};

export type ExportableData = {
  preferences: NewPreferences | undefined;
  grades: (NewGradeWithNewSubject & { categoryName?: string })[];
  subjects: (NewSubject & { categories?: ExportableCategory[] })[];
  gradebook: string;
};

type LegacyExportableData = Omit<
  ExportableData,
  "gradebook" | "grades" | "subjects"
> & {
  gradebook?: string;
  category?: string;
  grades: (ExportableData["grades"][number] & { partName?: string })[];
  subjects: (ExportableData["subjects"][number] & {
    parts?: ExportableCategory[];
  })[];
};

function normalizeImportedData(data: LegacyExportableData): ExportableData {
  return {
    ...data,
    gradebook: data.gradebook ?? data.category ?? "",
    subjects: data.subjects.map(({ parts, ...subject }) => ({
      ...subject,
      categories: subject.categories ?? parts,
    })),
    grades: data.grades.map(({ partName, ...grade }) => ({
      ...grade,
      categoryName: grade.categoryName ?? partName,
    })),
  };
}

export async function prepareDataForExport(
  gradebookName: string,
  gradebookId?: number | undefined
): Promise<ExportableData> {
  const preferences: Preferences = catchProblem(await getPreferences())[0];
  const grades: GradeWithSubject[] = catchProblem(
    await getAllGradesWithSubject(gradebookId)
  );
  const subjects: Subject[] = catchProblem(await getAllSubjects(gradebookId));
  const categories: SubjectCategory[] =
    catchProblem(
      await getCategoriesBySubjects(subjects.map((subject) => subject.id))
    ) ?? [];
  const categoryNameById = new Map(categories.map((category) => [category.id, category.name]));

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
    const categoryName =
      grade.grades.category_fk !== null
        ? categoryNameById.get(grade.grades.category_fk)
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
      ...(categoryName ? { categoryName } : {}),
    };
  });

  const strippedSubjects: ExportableData["subjects"] = subjects.map(
    (subject) => {
      const ownCategories = categories.filter((category) => category.subject_fk === subject.id);
      const toExportable = (category: SubjectCategory): ExportableCategory => {
        const children = ownCategories.filter((child) => child.parent_fk === category.id);
        return {
          name: category.name,
          weight: category.weight,
          ...(category.use_points
            ? { usePoints: true, maxPoints: category.max_points }
            : {}),
          ...(category.rounding ? { rounding: category.rounding } : {}),
          ...(children.length > 0
            ? { children: children.map(toExportable) }
            : {}),
        };
      };
      const subjectCategories = ownCategories
        .filter((category) => category.parent_fk === null)
        .map(toExportable);
      return {
        name: subject.name,
        weight: subject.weight,
        ...(subject.rounding ? { rounding: subject.rounding } : {}),
        ...(subjectCategories.length > 0 ? { categories: subjectCategories } : {}),
      };
    }
  );

  const exportableData = {
    preferences: strippedPreferences(),
    grades: strippedGrades,
    subjects: strippedSubjects,
    gradebook: gradebookName,
  };
  return exportableData;
}

export async function archiveGradebook(data: ExportableData): Promise<string> {
  zlib.gzip(JSON.stringify(data), async (err, buffer) => {
    if (!err) {
      let result = buffer.toString("base64");
      await insertArchivedata(result, data.gradebook);
    } else {
      logger.error(err);
    }
  });
  return "Gradebook archived";
}

export async function unarchiveGradebook(data: string): Promise<ExportableData> {
  let decodedData = Buffer.from(data, "base64");
  let result = zlib.gunzipSync(new Uint8Array(decodedData));
  return normalizeImportedData(JSON.parse(result.toString()));
}

export async function importData(
  data: ExportableData,
  purge: boolean,
  gradebookId?: number | undefined
) {
  data = normalizeImportedData(data);
  if (data.preferences) savePreferences(data.preferences);
  const nonUniqueSubjectsFromSubjects = data.subjects.map((subject) => {
    return {
      name: subject.name,
      weight: subject.weight,
      rounding: subject.rounding,
      categories: subject.categories,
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
        gradebook_fk: gradebookId,
      };
      const id: number | undefined = purge
        ? catchProblem(await addSubject(subject))
        : catchProblem(await getSubjectIdElseAdd(subject));
      const categoryIds = await importSubjectCategories(id, iteratingSubject.categories);
      return { name: subject.name, id, categoryIds };
    })
  );

  let results = data.grades.forEach(async (grade) => {
    let resultingSubject = subjectWithIds.find(
      (subject) => subject.name === grade.subjects.name
    );
    grade.grades.subject_fk = resultingSubject?.id;
    grade.grades.category_fk = grade.categoryName
      ? resultingSubject?.categoryIds.get(grade.categoryName.toLowerCase()) ?? null
      : null;
    grade.grades.gradebook_fk = gradebookId;
    grade.grades.date = new Date(grade.grades.date || Date.now());
    let result = catchProblem(await addGrade(grade.grades));
    return result;
  });
  return results;
}

function toCategoryInput(category: ExportableCategory): SubjectCategoryInput {
  return {
    name: category.name,
    weight: category.weight,
    usePoints: category.usePoints,
    maxPoints: category.maxPoints,
    rounding: category.rounding,
  };
}

function existingToInputs(existing: SubjectCategory[]): SubjectCategoryInput[] {
  const toInput = (category: SubjectCategory): SubjectCategoryInput => ({
    id: category.id,
    name: category.name,
    weight: category.weight,
    usePoints: category.use_points,
    maxPoints: category.max_points,
    rounding: category.rounding,
  });
  return existing
    .filter((category) => category.parent_fk === null)
    .map((category) => ({
      ...toInput(category),
      children: existing
        .filter((child) => child.parent_fk === category.id)
        .map(toInput),
    }));
}

function mergeCategories(
  current: SubjectCategoryInput[],
  imported: ExportableCategory[]
): boolean {
  const lower = (name: string | null | undefined) => name?.toLowerCase() ?? "";
  const known = new Set(
    current
      .flatMap((category) => [category, ...(category.children ?? [])])
      .map((category) => lower(category.name))
      .filter(Boolean)
  );
  let changed = false;
  for (const category of imported) {
    const children = category.children ?? [];
    const match = current.find((entry) =>
      category.name
        ? lower(entry.name) === lower(category.name)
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
          ...missingChildren.map(toCategoryInput),
        ];
        changed = true;
      }
      continue;
    }
    if (category.name && known.has(lower(category.name))) continue;
    if (category.name) known.add(lower(category.name));
    if (children.length > 0 && missingChildren.length === 0) continue;
    current.push({
      ...toCategoryInput(category),
      children: missingChildren.map(toCategoryInput),
    });
    changed = true;
  }
  return changed;
}

async function importSubjectCategories(
  subjectId: number | undefined,
  categories: ExportableCategory[] | undefined
): Promise<Map<string, number>> {
  if (!subjectId) return new Map();
  const existing: SubjectCategory[] =
    catchProblem(await getCategoriesBySubject(subjectId)) ?? [];
  let result = existing;
  if (categories && categories.length > 0) {
    const inputs = existingToInputs(existing);
    if (mergeCategories(inputs, categories)) {
      result =
        catchProblem(await setSubjectCategories(subjectId, inputs)) ?? existing;
    }
  }
  return new Map(
    result
      .filter((category) => category.name)
      .map((category) => [category.name!.toLowerCase(), category.id])
  );
}
