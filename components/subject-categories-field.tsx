"use client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { RoundingSelect } from "@/components/rounding-select";
import { SubjectCategory } from "@/db/schema";
import { cn, round, truncateText } from "@/lib/utils";
import {
  CalculatorIcon,
  ChevronDown,
  Info,
  Layers,
  Plus,
  RotateCcw,
  Scale,
  Trash,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { z } from "zod";

export type SubjectCategoryFormValue = {
  id?: number;
  name: string;
  weight: number;
  auto?: boolean;
  usePoints?: boolean;
  maxPoints?: number;
  rounding?: number | null;
  children?: SubjectCategoryFormValue[];
  moveGradesTo?: number;
};

const TARGET_TOTAL = 100;

export function balanceWeights(categories: SubjectCategoryFormValue[]): number[] {
  const manualSum = categories.reduce(
    (acc, category) =>
      !category.auto && Number.isFinite(category.weight) ? acc + category.weight : acc,
    0
  );
  const autoCount = categories.filter((category) => category.auto).length;
  const remainingCents = Math.max(
    0,
    Math.round((TARGET_TOTAL - manualSum) * 100)
  );
  const base = autoCount > 0 ? Math.floor(remainingCents / autoCount) : 0;
  let extra = remainingCents - base * autoCount;
  return categories.map((category) => {
    if (!category.auto) return category.weight;
    const cents = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra--;
    return cents / 100;
  });
}

function levelToFormValues(
  categories: SubjectCategory[],
  all: SubjectCategory[]
): SubjectCategoryFormValue[] {
  const values: SubjectCategoryFormValue[] = categories.map((category) => ({
    id: category.id,
    name: category.name ?? "",
    weight: category.weight,
    usePoints: category.use_points,
    maxPoints: category.max_points ?? undefined,
    rounding: category.rounding,
    auto: true,
    children: levelToFormValues(
      all.filter((child) => child.parent_fk === category.id),
      all
    ),
  }));
  const balanced = balanceWeights(values);
  const isEvenSplit = values.every(
    (category, index) => Math.abs(category.weight - balanced[index]) < 0.01
  );
  return values.map((category) => ({ ...category, auto: isEvenSplit }));
}

export function categoriesToFormValues(
  categories: SubjectCategory[]
): SubjectCategoryFormValue[] {
  return levelToFormValues(
    categories.filter((category) => category.parent_fk === null),
    categories
  );
}

export function leafFormCategories(
  categories: SubjectCategoryFormValue[] = []
): { category: SubjectCategoryFormValue; parent?: SubjectCategoryFormValue }[] {
  return categories.flatMap((category) =>
    category.children && category.children.length > 0
      ? category.children.map((child) => ({ category: child, parent: category }))
      : [{ category }]
  );
}

export function subjectCategoriesSchema(t: ReturnType<typeof useTranslations>) {
  const positiveNumber = (requiredMessage?: string) =>
    z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? requiredMessage
            : t("errors.invalid-type.number"),
      })
      .gt(0, { message: t("errors.must-be-positive") });
  const category = z.object({
    id: z.number().optional(),
    name: z.string().trim().max(255),
    weight: positiveNumber(t("errors.required")),
    auto: z.boolean().optional(),
    usePoints: z.boolean().optional(),
    maxPoints: positiveNumber().optional(),
    rounding: z.number().positive().nullable().optional(),
  });
  return z
    .array(
      category.extend({
        children: z.array(category).optional(),
        moveGradesTo: z.number().int().min(0).optional(),
      })
    )
    .superRefine((categories, ctx) => {
      const required = (path: (string | number)[]) =>
        ctx.addIssue({ code: "custom", message: t("errors.required"), path });
      categories.forEach((entry, index) => {
        const children = entry.children ?? [];
        if (children.length === 0 && entry.name.trim() === "")
          required([index, "name"]);
        children.forEach((child, childIndex) => {
          if (child.name.trim() === "")
            required([index, "children", childIndex, "name"]);
        });
      });
      const names = categories
        .flatMap((entry) => [entry, ...(entry.children ?? [])])
        .map((entry) => entry.name.trim().toLowerCase())
        .filter((name) => name !== "");
      if (new Set(names).size !== names.length)
        ctx.addIssue({
          code: "custom",
          message: t("subjects.categories.duplicate"),
        });
    });
}

function WeightTotal({
  total,
  canBalance,
  onBalance,
}: Readonly<{
  total: number;
  canBalance: boolean;
  onBalance: () => void;
}>) {
  const t = useTranslations();
  const rounded = round(total, 2);
  let state: "ok" | "under" | "over";
  let label: string;
  if (rounded === TARGET_TOTAL) {
    state = "ok";
    label = t("subjects.categories.total-ok");
  } else if (rounded < TARGET_TOTAL) {
    state = "under";
    label = t("subjects.categories.remaining", {
      remaining: round(TARGET_TOTAL - rounded, 2),
    });
  } else {
    state = "over";
    label = t("subjects.categories.over", {
      over: round(rounded - TARGET_TOTAL, 2),
    });
  }
  return (
    <div className="space-y-2">
      <div
        className="h-2 w-full rounded-full bg-muted overflow-hidden"
        aria-hidden="true"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300",
            state === "ok" && "bg-green-500",
            state === "under" && "bg-amber-500",
            state === "over" && "bg-red-500"
          )}
          style={{ width: `${Math.min(rounded, TARGET_TOTAL)}%` }}
        />
      </div>
      <div className="flex flex-row items-center justify-between gap-2 text-sm min-h-7">
        <span
          className={cn(
            state === "ok" && "text-muted-foreground",
            state === "under" && "text-amber-600 dark:text-amber-400",
            state === "over" && "text-red-600 dark:text-red-400"
          )}
        >
          {label}
        </span>
        {canBalance && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2"
            onClick={onBalance}
          >
            <Scale className="size-4 mr-1" />
            {t("subjects.categories.balance")}
          </Button>
        )}
      </div>
    </div>
  );
}

const richElement = (element: ReactNode) => () => element;

function ExistingGradesCategorySelect({
  labels,
  keys,
  value,
  onChange,
}: Readonly<{
  labels: string[];
  keys: string[];
  value: number;
  onChange: (index: number) => void;
}>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex max-w-48 items-baseline gap-0.5 align-bottom font-medium text-foreground underline decoration-dotted underline-offset-4 hover:decoration-solid"
        >
          <span className="truncate">{labels[value]}</span>
          <ChevronDown className="size-3.5 shrink-0 self-center" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup
          value={String(value)}
          onValueChange={(selected) => onChange(Number(selected))}
        >
          {labels.map((label, index) => (
            <DropdownMenuRadioItem key={keys[index]} value={String(index)}>
              {truncateText(label, 30).text}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function useBalancedWeights(
  name: string,
  categories: SubjectCategoryFormValue[],
  setValue: (name: any, value: any, options?: any) => void
) {
  useEffect(() => {
    const balanced = balanceWeights(categories);
    balanced.forEach((weight, index) => {
      if (categories[index]?.auto && categories[index].weight !== weight) {
        setValue(`${name}.${index}.weight`, weight);
      }
    });
  }, [name, categories, setValue]);
}

function useStableTotal(categories: SubjectCategoryFormValue[]) {
  const [lastTotal, setLastTotal] = useState(0);
  const currentTotal = categories.every((category) => Number.isFinite(category?.weight))
    ? categories.reduce((acc, category) => acc + category.weight, 0)
    : null;
  if (currentTotal !== null && currentTotal !== lastTotal)
    setLastTotal(currentTotal);
  return currentTotal ?? lastTotal;
}

function CategoryList({
  control,
  setValue,
  name,
  nested,
  onRemove,
  gradeCountByCategory = {},
}: Readonly<{
  control: any;
  setValue: (name: any, value: any, options?: any) => void;
  name: string;
  nested: boolean;
  onRemove: () => void;
  gradeCountByCategory?: Record<number, number>;
}>) {
  const t = useTranslations();
  const { fields, append, remove } = useFieldArray({ control, name });
  const watchedCategories: SubjectCategoryFormValue[] | undefined = useWatch({
    control,
    name,
  });
  const categories = useMemo(() => watchedCategories ?? [], [watchedCategories]);
  useBalancedWeights(name, categories, setValue);
  const total = useStableTotal(categories);
  const hasManual = categories.some((category) => !category?.auto);

  const addCategory = () =>
    append(
      { name: "", weight: 0, auto: true, usePoints: false, rounding: null },
      { shouldFocus: true }
    );

  return (
    <div className={cn("space-y-3", nested && "pl-3 border-l-2")}>
      {fields.map((item, index) => (
        <CategoryRow
          key={item.id}
          control={control}
          setValue={setValue}
          name={`${name}.${index}`}
          category={categories[index]}
          nested={nested}
          onRemove={() => {
            remove(index);
            onRemove();
          }}
          onChildRemoved={onRemove}
          gradeCount={
            categories[index]?.id ? gradeCountByCategory[categories[index].id!] ?? 0 : 0
          }
          gradeCountByCategory={gradeCountByCategory}
        />
      ))}

      {fields.length > 0 && (
        <WeightTotal
          total={total}
          canBalance={hasManual}
          onBalance={() =>
            categories.forEach((_, index) =>
              setValue(`${name}.${index}.auto`, true)
            )
          }
        />
      )}

      <Button
        type="button"
        variant={nested ? "ghost" : "outline"}
        size={nested ? "sm" : "default"}
        className={nested ? "h-8 px-2" : "w-full"}
        onClick={addCategory}
      >
        <Plus className="size-4 mr-2" />
        {nested && t("subjects.categories.add-sub")}
        {!nested &&
          (fields.length === 0
            ? t("subjects.categories.split")
            : t("subjects.categories.add"))}
      </Button>
    </div>
  );
}

function CategoryRow({
  control,
  setValue,
  name,
  category,
  nested,
  onRemove,
  onChildRemoved,
  gradeCount,
  gradeCountByCategory,
}: Readonly<{
  control: any;
  setValue: (name: any, value: any, options?: any) => void;
  name: string;
  category: SubjectCategoryFormValue | undefined;
  nested: boolean;
  onRemove: () => void;
  onChildRemoved: () => void;
  gradeCount: number;
  gradeCountByCategory: Record<number, number>;
}>) {
  const t = useTranslations();
  const isAuto = !!category?.auto;
  const isGroup = !nested && (category?.children?.length ?? 0) > 0;
  const usePoints = !isGroup && !!category?.usePoints;
  const children = category?.children ?? [];
  const groupPlaceholder = t("subjects.categories.group-name-placeholder", {
    name:
      children
        .map((child) => child?.name?.trim())
        .filter(Boolean)
        .join(" + ") || t("subjects.categories.group"),
  });
  const moveTo =
    category?.moveGradesTo !== undefined && category.moveGradesTo < children.length
      ? category.moveGradesTo
      : 0;
  return (
    <div className="rounded-md border bg-muted/30 p-3 space-y-3">
      <div className="flex flex-row gap-1 items-start">
        <FormField
          control={control}
          name={`${name}.name`}
          render={({ field }) => (
            <FormItem className="flex-1 min-w-0 mr-1">
              <FormControl>
                <Input
                  placeholder={
                    isGroup
                      ? groupPlaceholder
                      : t("subjects.categories.name-placeholder")
                  }
                  aria-label={t("subjects.categories.name-placeholder")}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={`${name}.weight`}
          render={({ field }) => (
            <FormItem className="w-24 shrink-0">
              <FormControl>
                <div className="relative">
                  <Input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    aria-label={t("subjects.categories.weight-placeholder")}
                    title={isAuto ? t("subjects.categories.auto-hint") : undefined}
                    className={cn("pr-7", isAuto && "text-muted-foreground")}
                    {...field}
                    value={
                      Number.isFinite(field.value) ? round(field.value, 2) : ""
                    }
                    onChange={(e) => {
                      setValue(`${name}.auto`, false);
                      field.onChange(
                        e.target.value === ""
                          ? Number.NaN
                          : Number(e.target.value)
                      );
                    }}
                    onBlur={() => {
                      if (!Number.isFinite(field.value)) field.onChange(0);
                      field.onBlur();
                    }}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                    %
                  </span>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {!isAuto && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0"
            title={t("subjects.categories.reset-weight")}
            aria-label={t("subjects.categories.reset-weight")}
            onClick={() => setValue(`${name}.auto`, true)}
          >
            <RotateCcw className="size-4" />
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0"
          title={t("subjects.categories.remove")}
          aria-label={t("subjects.categories.remove")}
          onClick={onRemove}
        >
          <Trash className="size-4 text-muted-foreground" />
        </Button>
      </div>

      {!isGroup && (
        <p className="-mt-1 text-xs text-muted-foreground">
          {t("subjects.categories.holds", { count: gradeCount })}
        </p>
      )}

      <div className="flex flex-row flex-wrap items-center gap-x-4 gap-y-2 min-h-8">
        {!isGroup && (
          <FormField
            control={control}
            name={`${name}.usePoints`}
            render={({ field }) => (
              <FormItem className="flex flex-row items-center gap-2 space-y-0">
                <FormControl>
                  <Switch
                    checked={!!field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <FormLabel className="flex flex-row items-center gap-1 font-normal cursor-pointer">
                  <CalculatorIcon className="size-4 text-muted-foreground" />
                  {t("subjects.categories.use-points")}
                </FormLabel>
              </FormItem>
            )}
          />
        )}
        {usePoints && (
          <FormField
            control={control}
            name={`${name}.maxPoints`}
            render={({ field }) => (
              <FormItem className="flex flex-row items-center gap-2 space-y-0">
                <FormLabel className="font-normal text-muted-foreground whitespace-nowrap">
                  {t("subjects.categories.max-points")}
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    className="w-24 h-8"
                    placeholder={t("subjects.categories.max-points-placeholder")}
                    {...field}
                    value={field.value ?? ""}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value)
                      )
                    }
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        <FormField
          control={control}
          name={`${name}.rounding`}
          render={({ field }) => (
            <FormItem className="space-y-0">
              <FormControl>
                <RoundingSelect value={field.value} onChange={field.onChange} />
              </FormControl>
            </FormItem>
          )}
        />
      </div>

      {!nested && (
        <CategoryList
          control={control}
          setValue={setValue}
          name={`${name}.children`}
          nested
          onRemove={() => {
            setValue(`${name}.moveGradesTo`, 0);
            onChildRemoved();
          }}
          gradeCountByCategory={gradeCountByCategory}
        />
      )}

      {isGroup && gradeCount > 0 && (
        <div className="flex flex-row items-start gap-2 text-sm text-muted-foreground">
          <Info className="size-4 mt-0.5 shrink-0" />
          <p>
            {t.rich("subjects.categories.move-grades", {
              count: gradeCount,
              category: richElement(
                <ExistingGradesCategorySelect
                  labels={children.map(
                    (child, index) =>
                      child?.name?.trim() ||
                      t("subjects.categories.unnamed", { number: index + 1 })
                  )}
                  keys={children.map((_, index) => String(index))}
                  value={moveTo}
                  onChange={(index) => setValue(`${name}.moveGradesTo`, index)}
                />
              ),
            })}
          </p>
        </div>
      )}
    </div>
  );
}

export function SubjectCategoriesField({
  control,
  setValue,
  unassignedGradeCount = 0,
  gradeCountByCategory,
}: Readonly<{
  control: any;
  setValue: (name: any, value: any, options?: any) => void;
  unassignedGradeCount?: number;
  gradeCountByCategory?: Record<number, number>;
}>) {
  const t = useTranslations();
  const watchedCategories: SubjectCategoryFormValue[] | undefined = useWatch({
    control,
    name: "categories",
  });
  const watchedAssignTo: number | undefined = useWatch({
    control,
    name: "assignExistingTo",
  });
  const categories = watchedCategories ?? [];
  const leaves = leafFormCategories(categories);
  const keptIds = new Set(
    categories.flatMap((category) => [category, ...(category.children ?? [])]).map((category) => category?.id)
  );
  const movingGradeCount =
    unassignedGradeCount +
    Object.entries(gradeCountByCategory ?? {}).reduce(
      (acc, [id, count]) => (keptIds.has(Number(id)) ? acc : acc + count),
      0
    );
  const assignTo =
    watchedAssignTo !== undefined && watchedAssignTo < leaves.length
      ? watchedAssignTo
      : 0;

  const categoryName = (category: SubjectCategoryFormValue, index: number) =>
    category?.name?.trim() || t("subjects.categories.unnamed", { number: index + 1 });
  const leafLabel = (index: number) => {
    const { category, parent } = leaves[index];
    const name = categoryName(category, (parent?.children ?? categories).indexOf(category));
    return parent?.name?.trim() ? `${parent.name.trim()} › ${name}` : name;
  };

  const resetAssignTo = () => {
    setValue("assignExistingTo", 0);
  };

  const categorySelect = (
    <ExistingGradesCategorySelect
      labels={leaves.map((_, index) => leafLabel(index))}
      keys={leaves.map((_, index) => String(index))}
      value={assignTo}
      onChange={(index) => setValue("assignExistingTo", index)}
    />
  );

  return (
    <FormField
      control={control}
      name="categories"
      render={() => (
        <FormItem className="rounded-lg border p-4 space-y-3">
          <div className="space-y-0.5">
            <FormLabel className="text-base flex flex-row items-center gap-2">
              <Layers className="size-4 text-muted-foreground" />
              {t("subjects.categories.title")}
            </FormLabel>
            <FormDescription>
              {categories.length === 0
                ? t("subjects.categories.empty")
                : t("subjects.categories.description")}
            </FormDescription>
          </div>

          {leaves.length > 0 && movingGradeCount > 0 && (
            <div className="flex flex-row items-start gap-2 text-sm text-muted-foreground">
              <Info className="size-4 mt-0.5 shrink-0" />
              <p>
                {t.rich("subjects.categories.existing-grades", {
                  count: movingGradeCount,
                  category: richElement(categorySelect),
                })}
              </p>
            </div>
          )}

          <CategoryList
            control={control}
            setValue={setValue}
            name="categories"
            nested={false}
            onRemove={resetAssignTo}
            gradeCountByCategory={gradeCountByCategory}
          />
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
