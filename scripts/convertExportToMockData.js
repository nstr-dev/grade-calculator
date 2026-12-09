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

function computeAverage(grades, parts, subjectRounding) {
  const children = (parentId) =>
    parts.filter((part) => (part.parent_fk ?? null) === parentId);
  const parentIds = new Set(parts.map((part) => part.parent_fk));
  const leafIds = new Set(
    parts.filter((part) => !parentIds.has(part.id)).map((part) => part.id)
  );
  const assigned = grades.filter(
    (grade) => grade.part_fk !== null && leafIds.has(grade.part_fk)
  );

  if (parts.length === 0 || assigned.length === 0) {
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

  const label = (part) =>
    part.name ??
    children(part.id)
      .map((child) => child.name)
      .join(" + ");
  const hasGrades = (part) => {
    const kids = children(part.id);
    if (kids.length === 0)
      return assigned.some((grade) => grade.part_fk === part.id);
    return kids.some(hasGrades);
  };
  const combine = (level, share) => {
    const activeWeight = level
      .filter(hasGrades)
      .reduce((acc, part) => acc + part.weight, 0);
    const entries = level.map((part) =>
      evaluate(
        part,
        activeWeight > 0 && hasGrades(part)
          ? (share * part.weight) / activeWeight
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
  const evaluate = (part, share) => {
    const kids = children(part.id);
    const base = {
      partId: part.id,
      parentId: part.parent_fk,
      name: label(part),
      weight: part.weight,
      rounding: part.rounding,
    };
    if (kids.length === 0) {
      const partGrades = assigned.filter((grade) => grade.part_fk === part.id);
      const raw = weightedMean(partGrades).average;
      return {
        ...base,
        effectiveWeight: raw === undefined ? 0 : share,
        rawAverage: raw ?? null,
        average: raw === undefined ? null : roundToStep(raw, part.rounding),
        gradeAmount: partGrades.length,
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
          : roundToStep(combined.raw, part.rounding),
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
    partAverages: result.entries,
    unassignedGradeAmount: grades.length - assigned.length,
  };
}

function buildParts(exported, subjects) {
  const parts = [];
  const addPart = (part, subject, parentId, index) => {
    const id = parts.length + 1;
    const children = part.children ?? [];
    parts.push({
      id,
      name: part.name ?? null,
      weight: part.weight,
      sort_order: index,
      use_points: children.length === 0 && !!part.usePoints,
      max_points: children.length === 0 ? part.maxPoints ?? null : null,
      rounding: part.rounding ?? null,
      parent_fk: parentId,
      subject_fk: subject.id,
      userId: "0",
    });
    children.forEach((child, childIndex) =>
      addPart(child, subject, id, childIndex)
    );
  };
  exported.subjects.forEach((exportedSubject, i) =>
    (exportedSubject.parts ?? []).forEach((part, index) =>
      addPart(part, subjects[i], null, index)
    )
  );
  return parts;
}

function buildMockData(exported) {
  const subjects = exported.subjects.map((s, i) => ({
    id: i + 1,
    name: s.name,
    weight: s.weight,
    rounding: s.rounding ?? null,
    category_fk: 0,
    userId: "0",
  }));
  const subjectByName = Object.fromEntries(subjects.map((s) => [s.name, s]));
  const parts = buildParts(exported, subjects);
  const partFor = (subjectId, name) =>
    name
      ? parts.find(
          (part) =>
            part.subject_fk === subjectId &&
            part.name?.toLowerCase() === name.toLowerCase()
        )
      : undefined;

  const data = exported.grades.map((g, idx) => {
    const subj = subjectByName[g.subjects.name];
    const part = partFor(subj.id, g.partName);
    return {
      grades: {
        id: idx + 1,
        value: g.grades.value,
        subject_fk: subj.id,
        description: g.grades.description,
        weight: g.grades.weight,
        date: g.grades.date,
        category_fk: 0,
        part_fk: part?.id ?? null,
        userId: "0",
      },
      subjects: subj,
      subject_parts: part ?? null,
    };
  });

  const averageData = subjects
    .map((subject) => {
      const grades = data
        .filter(({ grades }) => grades.subject_fk === subject.id)
        .map(({ grades }) => grades);
      if (grades.length === 0) return undefined;
      const subjectParts = parts.filter(
        (part) => part.subject_fk === subject.id
      );
      const result = computeAverage(grades, subjectParts, subject.rounding);
      const parentIds = new Set(subjectParts.map((part) => part.parent_fk));
      const partCount = subjectParts.filter(
        (part) => !parentIds.has(part.id)
      ).length;
      return {
        average: {
          subjectId: subject.id,
          ...result,
          passing: result.gradeAverage >= exported.preferences.passingGrade,
        },
        subject,
        ...(partCount > 0 ? { partCount } : {}),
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
