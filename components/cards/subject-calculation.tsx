"use client";
import { usePreferences } from "@/components/preferences-provider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Grade, GradeWithSubject, Subject } from "@/db/schema";
import { doesGradePass } from "@/lib/services/notAsyncLogic";
import { cn, round, truncateText } from "@/lib/utils";
import { Average, Empty, CategoryAverage } from "@/types/types";
import { Flag, Sigma } from "lucide-react";
import { useTranslations } from "next-intl";
import { ReactNode } from "react";

const MAX_EXPANDED_TERMS = 6;

type Operand = {
  name: string;
  value: number | Empty;
  weight: number;
  step?: number;
};

type Step = {
  key: string;
  number: number;
  kind: "leaf" | "group" | "final";
  name: string;
  categoryId?: number;
  weightLabel?: string;
  grades?: Grade[];
  operands?: Operand[];
  raw: number | Empty;
  result: number | Empty;
  rounding: number | Empty;
};

const fmt = (value: number) => String(round(value, 4));

function meanFormula(grades: Grade[]): string | null {
  if (grades.length === 0) return null;
  const weightOf = (grade: Grade) => grade.weight ?? 1;
  const allEqual = grades.every((grade) => weightOf(grade) === 1);
  if (grades.length === 1 && allEqual) return null;
  if (grades.length > MAX_EXPANDED_TERMS) {
    const sum = grades.reduce(
      (acc, grade) => acc + grade.value! * weightOf(grade),
      0
    );
    const weights = grades.reduce((acc, grade) => acc + weightOf(grade), 0);
    return allEqual
      ? `Σ ${fmt(sum)} ÷ ${grades.length}`
      : `Σ(grade × weight) ${fmt(sum)} ÷ Σ weight ${fmt(weights)}`;
  }
  const terms = grades.map((grade) =>
    weightOf(grade) === 1
      ? fmt(grade.value!)
      : `${fmt(grade.value!)} × ${fmt(weightOf(grade))}`
  );
  const numerator = grades.length > 1 ? `(${terms.join(" + ")})` : terms[0];
  const denominator = allEqual
    ? String(grades.length)
    : grades.length > 1
      ? `(${grades.map((grade) => fmt(weightOf(grade))).join(" + ")})`
      : fmt(weightOf(grades[0]));
  return `${numerator} ÷ ${denominator}`;
}

function combineFormula(operands: Operand[]): string | null {
  const active = operands.filter(
    (operand) => operand.value !== null && operand.value !== undefined
  );
  if (active.length < 2) return null;
  const total = active.reduce((acc, operand) => acc + operand.weight, 0);
  if (Math.abs(total - 100) < 0.01)
    return active
      .map((operand) => `${fmt(operand.value!)} × ${fmt(operand.weight)}%`)
      .join(" + ");
  const terms = active
    .map((operand) => `${fmt(operand.value!)} × ${fmt(operand.weight)}`)
    .join(" + ");
  return `(${terms}) ÷ ${fmt(total)}`;
}

function GradeValue({
  value,
  className,
}: Readonly<{ value: number | Empty; className?: string }>) {
  const preferences = usePreferences().preferences;
  if (value === null || value === undefined || !preferences)
    return <span className={cn("text-muted-foreground", className)}>–</span>;
  return (
    <span
      className={cn(
        "tabular-nums",
        doesGradePass(value, preferences) ? "text-green-400" : "text-red-400",
        className
      )}
    >
      {fmt(value)}
    </span>
  );
}

function Chip({
  children,
  muted = false,
}: Readonly<{ children: ReactNode; muted?: boolean }>) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1 rounded-md border bg-background px-1.5 py-0.5 text-xs",
        muted && "opacity-60"
      )}
    >
      {children}
    </span>
  );
}

function StepInputs({ step }: Readonly<{ step: Step }>) {
  const t = useTranslations();
  if (step.grades) {
    if (step.grades.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1.5">
        {step.grades.map((grade) => (
          <Chip key={grade.id}>
            <GradeValue value={grade.value} />
            {(grade.weight ?? 1) !== 1 && (
              <span className="text-muted-foreground tabular-nums">
                ×{fmt(grade.weight ?? 1)}
              </span>
            )}
          </Chip>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {step.operands?.map((operand) => {
        const counted = operand.value !== null && operand.value !== undefined;
        return (
          <Chip key={operand.name} muted={!counted}>
            {operand.step !== undefined && (
              <span className="text-muted-foreground tabular-nums">
                {operand.step}
              </span>
            )}
            <span className="max-w-32 truncate">{operand.name}</span>
            {counted ? (
              <GradeValue value={operand.value} className="font-medium" />
            ) : (
              <span className="text-muted-foreground">
                {t("subjects.calculation.not-counted")}
              </span>
            )}
            <span className="text-muted-foreground tabular-nums">
              · {fmt(operand.weight)}%
            </span>
          </Chip>
        );
      })}
    </div>
  );
}

function StepMath({ step }: Readonly<{ step: Step }>) {
  const t = useTranslations();
  const formula = step.grades
    ? meanFormula(step.grades)
    : combineFormula(step.operands ?? []);
  const hasRaw = step.raw !== null && step.raw !== undefined;
  const skipped = step.operands?.some(
    (operand) => operand.value === null || operand.value === undefined
  );
  return (
    <>
      {formula && hasRaw && (
        <p className="font-mono text-xs text-muted-foreground break-words leading-relaxed">
          {formula} = <span className="text-foreground">{fmt(step.raw!)}</span>
        </p>
      )}
      {skipped && hasRaw && (
        <p className="text-xs text-muted-foreground">
          {t("subjects.calculation.rescaled")}
        </p>
      )}
      {step.rounding && hasRaw && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 font-medium text-amber-600 dark:text-amber-400">
            <Sigma className="size-3" />
            {t("subjects.rounding.step", { step: step.rounding })}
          </span>
          <span className="font-mono tabular-nums text-muted-foreground">
            {fmt(step.raw!)} → <GradeValue value={step.result} />
          </span>
          {Math.abs(step.raw! - step.result!) < 1e-9 && (
            <span className="text-muted-foreground">
              {t("subjects.calculation.unchanged")}
            </span>
          )}
        </div>
      )}
    </>
  );
}

function StepItem({
  step,
  last,
  selected,
  passing,
}: Readonly<{
  step: Step;
  last: boolean;
  selected: boolean;
  passing?: boolean;
}>) {
  const t = useTranslations();
  const isFinal = step.kind === "final";
  const empty = step.raw === null || step.raw === undefined;
  return (
    <li className="relative flex gap-3">
      <div className="flex flex-col items-center">
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-full border bg-background text-xs tabular-nums text-muted-foreground",
            isFinal && "border-transparent bg-primary text-primary-foreground",
            step.kind === "group" && "border-foreground/40 text-foreground"
          )}
        >
          {isFinal ? <Flag className="size-3" /> : step.number}
        </span>
        {!last && <span className="mt-1 w-px flex-1 bg-border" />}
      </div>
      <div
        className={cn(
          "min-w-0 flex-1 space-y-2 rounded-md",
          !last && "mb-4",
          isFinal && "border bg-muted/30 p-3",
          !isFinal && selected && "-mx-2 -mt-1 bg-muted/50 px-2 py-1",
          empty && !isFinal && "opacity-60"
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p
              className={cn(
                "text-sm leading-6",
                (isFinal || step.kind === "group") && "font-medium"
              )}
            >
              {truncateText(step.name, 32).text}
            </p>
            {step.weightLabel && (
              <p className="text-xs text-muted-foreground">
                {step.weightLabel}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <GradeValue
              value={step.result}
              className={cn(
                "font-semibold",
                isFinal ? "text-2xl leading-none" : "text-base leading-6"
              )}
            />
            {isFinal && passing !== undefined && (
              <span
                className={cn(
                  "mt-1 text-xs font-medium",
                  passing ? "text-green-400" : "text-red-400"
                )}
              >
                {passing
                  ? t("subjects.calculation.passing")
                  : t("subjects.calculation.failing")}
              </span>
            )}
          </div>
        </div>
        {empty && !isFinal ? (
          <p className="text-xs text-muted-foreground">
            {t("subjects.calculation.no-grades")}
          </p>
        ) : (
          <>
            <StepInputs step={step} />
            <StepMath step={step} />
          </>
        )}
      </div>
    </li>
  );
}

function buildSteps(
  average: Average,
  grades: Grade[],
  subject: Subject,
  t: ReturnType<typeof useTranslations>
): Step[] {
  const steps: Step[] = [];
  const categories = average.categoryAverages ?? [];
  const finalName = t("subjects.calculation.final");

  if (categories.length === 0) {
    steps.push({
      key: "final",
      number: 1,
      kind: "final",
      name: finalName,
      grades,
      raw: average.rawGradeAverage ?? average.gradeAverage,
      result: average.gradeAverage,
      rounding: subject.rounding,
    });
    return steps;
  }

  const weightLabel = (category: CategoryAverage, parentName: string) =>
    [
      t("subjects.calculation.weight-of", {
        weight: round(category.weight, 2),
        parent: parentName,
      }),
      category.effectiveWeight > 0 && category.parentId
        ? t("subjects.calculation.overall", {
            share: round(category.effectiveWeight * 100, 2),
          })
        : undefined,
    ]
      .filter(Boolean)
      .join(" · ");

  const visit = (category: CategoryAverage, parentName: string): number => {
    if (category.children && category.children.length > 0) {
      const operands = category.children.map((child) => ({
        name: child.name,
        value: child.average,
        weight: child.weight,
        step: visit(child, category.name),
      }));
      steps.push({
        key: `category-${category.categoryId}`,
        number: steps.length + 1,
        kind: "group",
        name: category.name,
        categoryId: category.categoryId,
        weightLabel: weightLabel(category, parentName),
        operands,
        raw: category.rawAverage,
        result: category.average,
        rounding: category.rounding,
      });
      return steps.length;
    }
    steps.push({
      key: `category-${category.categoryId}`,
      number: steps.length + 1,
      kind: "leaf",
      name: category.name,
      categoryId: category.categoryId,
      weightLabel: weightLabel(category, parentName),
      grades: grades.filter((grade) => grade.category_fk === category.categoryId),
      raw: category.rawAverage,
      result: category.average,
      rounding: category.rounding,
    });
    return steps.length;
  };

  const operands = categories.map((category) => ({
    name: category.name,
    value: category.average,
    weight: category.weight,
    step: visit(category, t("subjects.calculation.final-parent")),
  }));
  steps.push({
    key: "final",
    number: steps.length + 1,
    kind: "final",
    name: finalName,
    operands,
    raw: average.rawGradeAverage ?? average.gradeAverage,
    result: average.gradeAverage,
    rounding: subject.rounding,
  });
  return steps;
}

export function SubjectCalculation({
  average,
  grades,
  subject,
  selectedCategoryId,
}: Readonly<{
  average: Average;
  grades: GradeWithSubject[];
  subject: Subject;
  selectedCategoryId?: number;
}>) {
  const t = useTranslations();
  const preferences = usePreferences().preferences;
  const validGrades = grades
    .map((grade) => grade.grades)
    .filter((grade) => grade.value !== null && grade.value !== undefined);
  if (validGrades.length === 0) return null;

  const steps = buildSteps(average, validGrades, subject, t);
  const passing =
    preferences &&
    average.gradeAverage !== null &&
    average.gradeAverage !== undefined
      ? doesGradePass(average.gradeAverage, preferences)
      : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("subjects.calculation.title")}</CardTitle>
        <CardDescription>{t("subjects.calculation.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ol>
          {steps.map((step, index) => (
            <StepItem
              key={step.key}
              step={step}
              last={index === steps.length - 1}
              selected={
                step.categoryId !== undefined && step.categoryId === selectedCategoryId
              }
              passing={passing}
            />
          ))}
        </ol>
        {!!average.unassignedGradeAmount && (
          <p className="pt-3 text-xs text-muted-foreground">
            {t("subjects.categories.unassigned", {
              count: average.unassignedGradeAmount,
            })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
