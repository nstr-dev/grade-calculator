"use client";
import { Button } from "@/components/ui/button";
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
import { cn, round } from "@/lib/utils";
import {
  CalculatorIcon,
  Layers,
  Plus,
  RotateCcw,
  Scale,
  Sparkles,
  Trash,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { z } from "zod";

export type SubjectPartFormValue = {
  id?: number | undefined;
  name: string;
  weight: number;
  auto?: boolean | undefined;
  usePoints?: boolean | undefined;
  maxPoints?: number | undefined;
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
}: {
  total: number;
  canBalance: boolean;
  onBalance: () => void;
}) {
  const t = useTranslations();
  const rounded = round(total, 2);
  const state =
    rounded === TARGET_TOTAL ? "ok" : rounded < TARGET_TOTAL ? "under" : "over";
  return (
    <div className="space-y-2">
      <div
        className="h-2 w-full rounded-full bg-muted overflow-hidden"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={TARGET_TOTAL}
        aria-valuenow={rounded}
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
          {state === "ok"
            ? t("subjects.parts.total-ok")
            : state === "under"
            ? t("subjects.parts.remaining", {
                remaining: round(TARGET_TOTAL - rounded, 2),
              })
            : t("subjects.parts.over", {
                over: round(rounded - TARGET_TOTAL, 2),
              })}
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
}: {
  control: any;
  setValue: (name: any, value: any, options?: any) => void;
}) {
  const t = useTranslations();
  const { fields, append, remove } = useFieldArray({ control, name: "parts" });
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

  const lastTotal = useRef(0);
  if (parts.every((part) => Number.isFinite(part?.weight)))
    lastTotal.current = parts.reduce((acc, part) => acc + part.weight, 0);
  const total = lastTotal.current;
  const hasManual = parts.some((part) => !part?.auto);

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
                <div className="flex flex-row flex-wrap gap-1 items-start">
                  <FormField
                    control={control}
                    name={`parts.${index}.name`}
                    render={({ field }) => (
                      <FormItem className="flex-1 basis-40 min-w-0 mr-1">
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
                                    ? NaN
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
                  {isAuto ? (
                    <span
                      className="inline-flex size-10 shrink-0 items-center justify-center text-muted-foreground"
                      title={t("subjects.parts.auto-hint")}
                      aria-label={t("subjects.parts.auto-hint")}
                      role="img"
                    >
                      <Sparkles className="size-4" />
                    </span>
                  ) : (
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
                    onClick={() => remove(index)}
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
