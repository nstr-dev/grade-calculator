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
import { useEffect, useMemo, useState } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { z } from "zod";

export type SubjectPartFormValue = {
  id?: number;
  name: string;
  weight: number;
  auto?: boolean;
  usePoints?: boolean;
  maxPoints?: number;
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

export function partsToFormValues(
  parts: SubjectPart[]
): SubjectPartFormValue[] {
  const values = parts.map((part) => ({
    id: part.id,
    name: part.name,
    weight: part.weight,
    usePoints: part.use_points,
    maxPoints: part.max_points ?? undefined,
    auto: true,
  }));
  const balanced = balanceWeights(values);
  const isEvenSplit = values.every(
    (part, index) => Math.abs(part.weight - balanced[index]) < 0.01
  );
  return values.map((part) => ({ ...part, auto: isEvenSplit }));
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
  return z
    .array(
      z.object({
        id: z.number().optional(),
        name: z
          .string()
          .trim()
          .min(1, { message: t("errors.required") })
          .max(255),
        weight: positiveNumber(t("errors.required")),
        auto: z.boolean().optional(),
        usePoints: z.boolean().optional(),
        maxPoints: positiveNumber().optional(),
      })
    )
    .refine(
      (parts) =>
        new Set(parts.map((part) => part.name.trim().toLowerCase())).size ===
        parts.length,
      { message: t("subjects.parts.duplicate") }
    );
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

export function SubjectPartsField({
  control,
  setValue,
  unassignedGradeCount = 0,
}: Readonly<{
  control: any;
  setValue: (name: any, value: any, options?: any) => void;
  unassignedGradeCount?: number;
}>) {
  const t = useTranslations();
  const { fields, append, remove } = useFieldArray({ control, name: "parts" });
  const watchedAssignTo: number | undefined = useWatch({
    control,
    name: "assignExistingTo",
  });
  const assignTo =
    watchedAssignTo !== undefined && watchedAssignTo < fields.length
      ? watchedAssignTo
      : 0;
  const watchedParts: SubjectPartFormValue[] | undefined = useWatch({
    control,
    name: "parts",
  });
  const parts = useMemo(() => watchedParts ?? [], [watchedParts]);

  useEffect(() => {
    const balanced = balanceWeights(parts);
    balanced.forEach((weight, index) => {
      if (parts[index]?.auto && parts[index].weight !== weight) {
        setValue(`parts.${index}.weight`, weight);
      }
    });
  }, [parts, setValue]);

  const [lastTotal, setLastTotal] = useState(0);
  const currentTotal = parts.every((part) => Number.isFinite(part?.weight))
    ? parts.reduce((acc, part) => acc + part.weight, 0)
    : null;
  if (currentTotal !== null && currentTotal !== lastTotal)
    setLastTotal(currentTotal);
  const total = currentTotal ?? lastTotal;
  const hasManual = parts.some((part) => !part?.auto);

  const partLabel = (index: number) =>
    parts[index]?.name.trim() ||
    t("subjects.parts.unnamed", { number: index + 1 });

  const removePart = (index: number) => {
    remove(index);
    if (unassignedGradeCount === 0) return;
    if (index < assignTo) setValue("assignExistingTo", assignTo - 1);
    else if (index === assignTo) setValue("assignExistingTo", 0);
  };

  const addPart = () =>
    append(
      { name: "", weight: 0, auto: true, usePoints: false },
      { shouldFocus: true }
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
              {fields.length === 0
                ? t("subjects.parts.empty")
                : t("subjects.parts.description")}
            </FormDescription>
          </div>

          {fields.map((item, index) => {
            const part = parts[index];
            const isAuto = !!part?.auto;
            const usePoints = !!part?.usePoints;
            return (
              <div
                key={item.id}
                className="rounded-md border bg-muted/30 p-3 space-y-3"
              >
                <div className="flex flex-row gap-1 items-start">
                  <FormField
                    control={control}
                    name={`parts.${index}.name`}
                    render={({ field }) => (
                      <FormItem className="flex-1 min-w-0 mr-1">
                        <FormControl>
                          <Input
                            placeholder={t("subjects.parts.name-placeholder")}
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
                    name={`parts.${index}.weight`}
                    render={({ field }) => (
                      <FormItem className="w-24 shrink-0">
                        <FormControl>
                          <div className="relative">
                            <Input
                              type="number"
                              step="any"
                              inputMode="decimal"
                              aria-label={t("subjects.parts.weight-placeholder")}
                              title={
                                isAuto
                                  ? t("subjects.parts.auto-hint")
                                  : undefined
                              }
                              className={cn(
                                "pr-7",
                                isAuto && "text-muted-foreground"
                              )}
                              {...field}
                              value={
                                Number.isFinite(field.value)
                                  ? round(field.value, 2)
                                  : ""
                              }
                              onChange={(e) => {
                                setValue(`parts.${index}.auto`, false);
                                field.onChange(
                                  e.target.value === ""
                                    ? Number.NaN
                                    : Number(e.target.value)
                                );
                              }}
                              onBlur={() => {
                                if (!Number.isFinite(field.value))
                                  field.onChange(0);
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
                      onClick={() => setValue(`parts.${index}.auto`, true)}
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
                    onClick={() => removePart(index)}
                  >
                    <Trash className="size-4 text-muted-foreground" />
                  </Button>
                </div>

                <div className="flex flex-row flex-wrap items-center gap-x-4 gap-y-2 min-h-8">
                  <FormField
                    control={control}
                    name={`parts.${index}.usePoints`}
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
                  {usePoints && (
                    <FormField
                      control={control}
                      name={`parts.${index}.maxPoints`}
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
                              placeholder={t(
                                "subjects.parts.max-points-placeholder"
                              )}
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
                </div>
              </div>
            );
          })}

          {fields.length > 0 && (
            <WeightTotal
              total={total}
              canBalance={hasManual}
              onBalance={() =>
                parts.forEach((_, index) =>
                  setValue(`parts.${index}.auto`, true)
                )
              }
            />
          )}

          {fields.length > 0 && unassignedGradeCount > 0 && (
            <div className="flex flex-row items-start gap-2 text-sm text-muted-foreground">
              <Info className="size-4 mt-0.5 shrink-0" />
              <p>
                {t.rich("subjects.parts.existing-grades", {
                  count: unassignedGradeCount,
                  part: () => (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="inline-flex max-w-48 items-baseline gap-0.5 align-bottom font-medium text-foreground underline decoration-dotted underline-offset-4 hover:decoration-solid"
                        >
                          <span className="truncate">{partLabel(assignTo)}</span>
                          <ChevronDown className="size-3.5 shrink-0 self-center" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        <DropdownMenuRadioGroup
                          value={String(assignTo)}
                          onValueChange={(value) =>
                            setValue("assignExistingTo", Number(value))
                          }
                        >
                          {fields.map((item, index) => (
                            <DropdownMenuRadioItem
                              key={item.id}
                              value={String(index)}
                            >
                              {truncateText(partLabel(index), 30).text}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ),
                })}
              </p>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={addPart}
          >
            <Plus className="size-4 mr-2" />
            {fields.length === 0
              ? t("subjects.parts.split")
              : t("subjects.parts.add")}
          </Button>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
