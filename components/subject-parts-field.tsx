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
import { SubjectPart } from "@/db/schema";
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

export type SubjectPartFormValue = {
  id?: number;
  name: string;
  weight: number;
  auto?: boolean;
  usePoints?: boolean;
  maxPoints?: number;
  rounding?: number | null;
  children?: SubjectPartFormValue[];
  moveGradesTo?: number;
};

const TARGET_TOTAL = 100;

export function balanceWeights(parts: SubjectPartFormValue[]): number[] {
  const manualSum = parts.reduce(
    (acc, part) =>
      !part.auto && Number.isFinite(part.weight) ? acc + part.weight : acc,
    0
  );
  const autoCount = parts.filter((part) => part.auto).length;
  const remainingCents = Math.max(
    0,
    Math.round((TARGET_TOTAL - manualSum) * 100)
  );
  const base = autoCount > 0 ? Math.floor(remainingCents / autoCount) : 0;
  let extra = remainingCents - base * autoCount;
  return parts.map((part) => {
    if (!part.auto) return part.weight;
    const cents = base + (extra > 0 ? 1 : 0);
    if (extra > 0) extra--;
    return cents / 100;
  });
}

function levelToFormValues(
  parts: SubjectPart[],
  all: SubjectPart[]
): SubjectPartFormValue[] {
  const values: SubjectPartFormValue[] = parts.map((part) => ({
    id: part.id,
    name: part.name ?? "",
    weight: part.weight,
    usePoints: part.use_points,
    maxPoints: part.max_points ?? undefined,
    rounding: part.rounding,
    auto: true,
    children: levelToFormValues(
      all.filter((child) => child.parent_fk === part.id),
      all
    ),
  }));
  const balanced = balanceWeights(values);
  const isEvenSplit = values.every(
    (part, index) => Math.abs(part.weight - balanced[index]) < 0.01
  );
  return values.map((part) => ({ ...part, auto: isEvenSplit }));
}

export function partsToFormValues(
  parts: SubjectPart[]
): SubjectPartFormValue[] {
  return levelToFormValues(
    parts.filter((part) => part.parent_fk === null),
    parts
  );
}

export function leafFormParts(
  parts: SubjectPartFormValue[] = []
): { part: SubjectPartFormValue; parent?: SubjectPartFormValue }[] {
  return parts.flatMap((part) =>
    part.children && part.children.length > 0
      ? part.children.map((child) => ({ part: child, parent: part }))
      : [{ part }]
  );
}

export function subjectPartsSchema(t: ReturnType<typeof useTranslations>) {
  const positiveNumber = (requiredMessage?: string) =>
    z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? requiredMessage
            : t("errors.invalid-type.number"),
      })
      .gt(0, { message: t("errors.must-be-positive") });
  const part = z.object({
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
      part.extend({
        children: z.array(part).optional(),
        moveGradesTo: z.number().int().min(0).optional(),
      })
    )
    .superRefine((parts, ctx) => {
      const required = (path: (string | number)[]) =>
        ctx.addIssue({ code: "custom", message: t("errors.required"), path });
      parts.forEach((entry, index) => {
        const children = entry.children ?? [];
        if (children.length === 0 && entry.name.trim() === "")
          required([index, "name"]);
        children.forEach((child, childIndex) => {
          if (child.name.trim() === "")
            required([index, "children", childIndex, "name"]);
        });
      });
      const names = parts
        .flatMap((entry) => [entry, ...(entry.children ?? [])])
        .map((entry) => entry.name.trim().toLowerCase())
        .filter((name) => name !== "");
      if (new Set(names).size !== names.length)
        ctx.addIssue({
          code: "custom",
          message: t("subjects.parts.duplicate"),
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
    label = t("subjects.parts.total-ok");
  } else if (rounded < TARGET_TOTAL) {
    state = "under";
    label = t("subjects.parts.remaining", {
      remaining: round(TARGET_TOTAL - rounded, 2),
    });
  } else {
    state = "over";
    label = t("subjects.parts.over", {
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
            {t("subjects.parts.balance")}
          </Button>
        )}
      </div>
    </div>
  );
}

const richElement = (element: ReactNode) => () => element;

function ExistingGradesPartSelect({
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
  parts: SubjectPartFormValue[],
  setValue: (name: any, value: any, options?: any) => void
) {
  useEffect(() => {
    const balanced = balanceWeights(parts);
    balanced.forEach((weight, index) => {
      if (parts[index]?.auto && parts[index].weight !== weight) {
        setValue(`${name}.${index}.weight`, weight);
      }
    });
  }, [name, parts, setValue]);
}

function useStableTotal(parts: SubjectPartFormValue[]) {
  const [lastTotal, setLastTotal] = useState(0);
  const currentTotal = parts.every((part) => Number.isFinite(part?.weight))
    ? parts.reduce((acc, part) => acc + part.weight, 0)
    : null;
  if (currentTotal !== null && currentTotal !== lastTotal)
    setLastTotal(currentTotal);
  return currentTotal ?? lastTotal;
}

function PartList({
  control,
  setValue,
  name,
  nested,
  onRemove,
  gradeCountByPart = {},
}: Readonly<{
  control: any;
  setValue: (name: any, value: any, options?: any) => void;
  name: string;
  nested: boolean;
  onRemove: () => void;
  gradeCountByPart?: Record<number, number>;
}>) {
  const t = useTranslations();
  const { fields, append, remove } = useFieldArray({ control, name });
  const watchedParts: SubjectPartFormValue[] | undefined = useWatch({
    control,
    name,
  });
  const parts = useMemo(() => watchedParts ?? [], [watchedParts]);
  useBalancedWeights(name, parts, setValue);
  const total = useStableTotal(parts);
  const hasManual = parts.some((part) => !part?.auto);

  const addPart = () =>
    append(
      { name: "", weight: 0, auto: true, usePoints: false, rounding: null },
      { shouldFocus: true }
    );

  return (
    <div className={cn("space-y-3", nested && "pl-3 border-l-2")}>
      {fields.map((item, index) => (
        <PartRow
          key={item.id}
          control={control}
          setValue={setValue}
          name={`${name}.${index}`}
          part={parts[index]}
          nested={nested}
          onRemove={() => {
            remove(index);
            onRemove();
          }}
          onChildRemoved={onRemove}
          gradeCount={
            parts[index]?.id ? gradeCountByPart[parts[index].id!] ?? 0 : 0
          }
          gradeCountByPart={gradeCountByPart}
        />
      ))}

      {fields.length > 0 && (
        <WeightTotal
          total={total}
          canBalance={hasManual}
          onBalance={() =>
            parts.forEach((_, index) =>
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
        onClick={addPart}
      >
        <Plus className="size-4 mr-2" />
        {nested && t("subjects.parts.add-sub")}
        {!nested &&
          (fields.length === 0
            ? t("subjects.parts.split")
            : t("subjects.parts.add"))}
      </Button>
    </div>
  );
}

function PartRow({
  control,
  setValue,
  name,
  part,
  nested,
  onRemove,
  onChildRemoved,
  gradeCount,
  gradeCountByPart,
}: Readonly<{
  control: any;
  setValue: (name: any, value: any, options?: any) => void;
  name: string;
  part: SubjectPartFormValue | undefined;
  nested: boolean;
  onRemove: () => void;
  onChildRemoved: () => void;
  gradeCount: number;
  gradeCountByPart: Record<number, number>;
}>) {
  const t = useTranslations();
  const isAuto = !!part?.auto;
  const isGroup = !nested && (part?.children?.length ?? 0) > 0;
  const usePoints = !isGroup && !!part?.usePoints;
  const children = part?.children ?? [];
  const groupPlaceholder = t("subjects.parts.group-name-placeholder", {
    name:
      children
        .map((child) => child?.name?.trim())
        .filter(Boolean)
        .join(" + ") || t("subjects.parts.group"),
  });
  const moveTo =
    part?.moveGradesTo !== undefined && part.moveGradesTo < children.length
      ? part.moveGradesTo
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
                      : t("subjects.parts.name-placeholder")
                  }
                  aria-label={t("subjects.parts.name-placeholder")}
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
                    aria-label={t("subjects.parts.weight-placeholder")}
                    title={isAuto ? t("subjects.parts.auto-hint") : undefined}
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
            title={t("subjects.parts.reset-weight")}
            aria-label={t("subjects.parts.reset-weight")}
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
          title={t("subjects.parts.remove")}
          aria-label={t("subjects.parts.remove")}
          onClick={onRemove}
        >
          <Trash className="size-4 text-muted-foreground" />
        </Button>
      </div>

      {!isGroup && (
        <p className="-mt-1 text-xs text-muted-foreground">
          {t("subjects.parts.holds", { count: gradeCount })}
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
                  {t("subjects.parts.use-points")}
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
                  {t("subjects.parts.max-points")}
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="any"
                    inputMode="decimal"
                    className="w-24 h-8"
                    placeholder={t("subjects.parts.max-points-placeholder")}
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
        <PartList
          control={control}
          setValue={setValue}
          name={`${name}.children`}
          nested
          onRemove={() => {
            setValue(`${name}.moveGradesTo`, 0);
            onChildRemoved();
          }}
          gradeCountByPart={gradeCountByPart}
        />
      )}

      {isGroup && gradeCount > 0 && (
        <div className="flex flex-row items-start gap-2 text-sm text-muted-foreground">
          <Info className="size-4 mt-0.5 shrink-0" />
          <p>
            {t.rich("subjects.parts.move-grades", {
              count: gradeCount,
              part: richElement(
                <ExistingGradesPartSelect
                  labels={children.map(
                    (child, index) =>
                      child?.name?.trim() ||
                      t("subjects.parts.unnamed", { number: index + 1 })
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

export function SubjectPartsField({
  control,
  setValue,
  unassignedGradeCount = 0,
  gradeCountByPart,
}: Readonly<{
  control: any;
  setValue: (name: any, value: any, options?: any) => void;
  unassignedGradeCount?: number;
  gradeCountByPart?: Record<number, number>;
}>) {
  const t = useTranslations();
  const watchedParts: SubjectPartFormValue[] | undefined = useWatch({
    control,
    name: "parts",
  });
  const watchedAssignTo: number | undefined = useWatch({
    control,
    name: "assignExistingTo",
  });
  const parts = watchedParts ?? [];
  const leaves = leafFormParts(parts);
  const keptIds = new Set(
    parts.flatMap((part) => [part, ...(part.children ?? [])]).map((part) => part?.id)
  );
  const movingGradeCount =
    unassignedGradeCount +
    Object.entries(gradeCountByPart ?? {}).reduce(
      (acc, [id, count]) => (keptIds.has(Number(id)) ? acc : acc + count),
      0
    );
  const assignTo =
    watchedAssignTo !== undefined && watchedAssignTo < leaves.length
      ? watchedAssignTo
      : 0;

  const partName = (part: SubjectPartFormValue, index: number) =>
    part?.name?.trim() || t("subjects.parts.unnamed", { number: index + 1 });
  const leafLabel = (index: number) => {
    const { part, parent } = leaves[index];
    const name = partName(part, (parent?.children ?? parts).indexOf(part));
    return parent?.name?.trim() ? `${parent.name.trim()} › ${name}` : name;
  };

  const resetAssignTo = () => {
    setValue("assignExistingTo", 0);
  };

  const partSelect = (
    <ExistingGradesPartSelect
      labels={leaves.map((_, index) => leafLabel(index))}
      keys={leaves.map((_, index) => String(index))}
      value={assignTo}
      onChange={(index) => setValue("assignExistingTo", index)}
    />
  );

  return (
    <FormField
      control={control}
      name="parts"
      render={() => (
        <FormItem className="rounded-lg border p-4 space-y-3">
          <div className="space-y-0.5">
            <FormLabel className="text-base flex flex-row items-center gap-2">
              <Layers className="size-4 text-muted-foreground" />
              {t("subjects.parts.title")}
            </FormLabel>
            <FormDescription>
              {parts.length === 0
                ? t("subjects.parts.empty")
                : t("subjects.parts.description")}
            </FormDescription>
          </div>

          {leaves.length > 0 && movingGradeCount > 0 && (
            <div className="flex flex-row items-start gap-2 text-sm text-muted-foreground">
              <Info className="size-4 mt-0.5 shrink-0" />
              <p>
                {t.rich("subjects.parts.existing-grades", {
                  count: movingGradeCount,
                  part: richElement(partSelect),
                })}
              </p>
            </div>
          )}

          <PartList
            control={control}
            setValue={setValue}
            name="parts"
            nested={false}
            onRemove={resetAssignTo}
            gradeCountByPart={gradeCountByPart}
          />
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
