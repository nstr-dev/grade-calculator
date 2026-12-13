// USAGE: node scripts/convertExportToMockData.js ./export.json > ./mockdata-export.ts

const fs = require("fs");
const path = require("path");

function roundToStep(value, step) {
  if (!step || step <= 0) return value;
  return Math.round((Math.round(value / step + 1e-9) * step) * 1e6) / 1e6;
}

function weightedMean(grades) {
  let sum = 0;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const grade of grades) {
    const weight = grade.weight ?? 1;
    sum += grade.value;
    weightedSum += grade.value * weight;
    totalWeight += weight;
  }
  return {
    sum,
    weightedSum,
    totalWeight,
    average: totalWeight > 0 ? weightedSum / totalWeight : undefined,
  };
}

function computeAverage(grades, categories, subjectRounding) {
  const children = (parentId) =>
    categories.filter((category) => (category.parent_fk ?? null) === parentId);
  const parentIds = new Set(categories.map((category) => category.parent_fk));
  const leafIds = new Set(
    categories.filter((category) => !parentIds.has(category.id)).map((category) => category.id)
  );
  const assigned = grades.filter(
    (grade) => grade.category_fk !== null && leafIds.has(grade.category_fk)
  );

  if (categories.length === 0 || assigned.length === 0) {
    const flat = weightedMean(grades);
    return {
      gradeAverage: roundToStep(flat.average, subjectRounding),
      rawGradeAverage: flat.average,
      gradeAmount: grades.length,
      gradeWeightedAmount: flat.totalWeight,
      gradeSum: flat.sum,
      gradeWeightedSum: flat.weightedSum,
    };
  }

  const label = (category) =>
    category.name ??
    children(category.id)
      .map((child) => child.name)
      .join(" + ");
  const hasGrades = (category) => {
    const kids = children(category.id);
    if (kids.length === 0)
      return assigned.some((grade) => grade.category_fk === category.id);
    return kids.some(hasGrades);
  };
  const combine = (level, share) => {
    const activeWeight = level
      .filter(hasGrades)
      .reduce((acc, category) => acc + category.weight, 0);
    const entries = level.map((category) =>
      evaluate(
        category,
        activeWeight > 0 && hasGrades(category)
          ? (share * category.weight) / activeWeight
          : 0
      )
    );
    const raw =
      activeWeight > 0
        ? entries.reduce(
            (acc, entry, index) =>
              entry.average === null
                ? acc
                : acc + entry.average * level[index].weight,
            0
          ) / activeWeight
        : undefined;
    return { raw, entries };
  };
  const evaluate = (category, share) => {
    const kids = children(category.id);
    const base = {
      categoryId: category.id,
      parentId: category.parent_fk,
      name: label(category),
      weight: category.weight,
      rounding: category.rounding,
    };
    if (kids.length === 0) {
      const categoryGrades = assigned.filter((grade) => grade.category_fk === category.id);
      const raw = weightedMean(categoryGrades).average;
      return {
        ...base,
        effectiveWeight: raw === undefined ? 0 : share,
        rawAverage: raw ?? null,
        average: raw === undefined ? null : roundToStep(raw, category.rounding),
        gradeAmount: categoryGrades.length,
      };
    }
    const combined = combine(kids, share);
    return {
      ...base,
      effectiveWeight: combined.raw === undefined ? 0 : share,
      rawAverage: combined.raw ?? null,
      average:
        combined.raw === undefined
          ? null
          : roundToStep(combined.raw, category.rounding),
      gradeAmount: combined.entries.reduce(
        (acc, entry) => acc + entry.gradeAmount,
        0
      ),
      children: combined.entries,
    };
  };

  const counted = weightedMean(assigned);
  const result = combine(children(null), 1);
  const average = roundToStep(result.raw, subjectRounding);
  return {
    gradeAverage: average,
    rawGradeAverage: result.raw,
    gradeAmount: assigned.length,
    gradeWeightedAmount: counted.totalWeight,
    gradeSum: counted.sum,
    gradeWeightedSum: average * counted.totalWeight,
    categoryAverages: result.entries,
    unassignedGradeAmount: grades.length - assigned.length,
  };
}

function buildCategories(exported, subjects) {
  const categories = [];
  const addCategory = (category, subject, parentId, index) => {
    const id = categories.length + 1;
    const children = category.children ?? [];
    categories.push({
      id,
      name: category.name ?? null,
      weight: category.weight,
      sort_order: index,
      use_points: children.length === 0 && !!category.usePoints,
      max_points: children.length === 0 ? category.maxPoints ?? null : null,
      rounding: category.rounding ?? null,
      parent_fk: parentId,
      subject_fk: subject.id,
      userId: "0",
    });
    children.forEach((child, childIndex) =>
      addCategory(child, subject, id, childIndex)
    );
  };
  exported.subjects.forEach((exportedSubject, i) =>
    (exportedSubject.categories ?? []).forEach((category, index) =>
      addCategory(category, subjects[i], null, index)
    )
  );
  return categories;
}

function buildMockData(exported) {
  const subjects = exported.subjects.map((s, i) => ({
    id: i + 1,
    name: s.name,
    weight: s.weight,
    rounding: s.rounding ?? null,
    gradebook_fk: 0,
    userId: "0",
  }));
  const subjectByName = Object.fromEntries(subjects.map((s) => [s.name, s]));
  const categories = buildCategories(exported, subjects);
  const categoryFor = (subjectId, name) =>
    name
      ? categories.find(
          (category) =>
            category.subject_fk === subjectId &&
            category.name?.toLowerCase() === name.toLowerCase()
        )
      : undefined;

  const data = exported.grades.map((g, idx) => {
    const subj = subjectByName[g.subjects.name];
    const category = categoryFor(subj.id, g.categoryName);
    return {
      grades: {
        id: idx + 1,
        value: g.grades.value,
        subject_fk: subj.id,
        description: g.grades.description,
        weight: g.grades.weight,
        date: g.grades.date,
        gradebook_fk: 0,
        category_fk: category?.id ?? null,
        userId: "0",
      },
      subjects: subj,
      subject_categories: category ?? null,
    };
  });

  const averageData = subjects
    .map((subject) => {
      const grades = data
        .filter(({ grades }) => grades.subject_fk === subject.id)
        .map(({ grades }) => grades);
      if (grades.length === 0) return undefined;
      const subjectCategories = categories.filter(
        (category) => category.subject_fk === subject.id
      );
      const result = computeAverage(grades, subjectCategories, subject.rounding);
      const parentIds = new Set(subjectCategories.map((category) => category.parent_fk));
      const categoryCount = subjectCategories.filter(
        (category) => !parentIds.has(category.id)
      ).length;
      return {
        average: {
          subjectId: subject.id,
          ...result,
          passing: result.gradeAverage >= exported.preferences.passingGrade,
        },
        subject,
        ...(categoryCount > 0 ? { categoryCount } : {}),
      };
    })
    .filter(Boolean);

  return { data, averageData };
}

if (require.main === module) {
  const [, , inputFile] = process.argv;
  if (!inputFile) {
    console.error("Usage: node convert.js exported.json");
    process.exit(1);
  }

  const exported = JSON.parse(fs.readFileSync(path.resolve(inputFile), "utf8"));
  const { data, averageData } = buildMockData(exported);

  // emit TS module
  console.log(
    `import { GradeWithSubject } from "@/db/schema";
import { AverageWithSubject } from "@/types/types";

export const MOCKDATA: {
  data: GradeWithSubject[];
  averageData: AverageWithSubject[];
  failingData: (data: AverageWithSubject[]) => AverageWithSubject[];
  passingData: (data: AverageWithSubject[]) => AverageWithSubject[];
} = {
  data: ${JSON.stringify(data, null, 2).replace(
    /"date":\s*"([^"]+)"/g,
    `"date": new Date("$1")`
  )},
  averageData: ${JSON.stringify(averageData, null, 2)},
  failingData: (data: AverageWithSubject[]) =>
    data.filter(
      (average: AverageWithSubject) => average.average?.passing === false
    ),
  passingData: (data: AverageWithSubject[]) =>
    data.filter((average: AverageWithSubject) => average.average?.passing)
};`
  );
}
