"use client";
import {
  ReadoutLabel,
  ReadoutPanel,
  SegmentDigits,
} from "@/components/landing/readout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  calculateLanding,
  LANDING_SCALE,
  LandingGrade,
  saveLandingDraft,
} from "@/lib/landing-calculator";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { ArrowRight, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";

type Row = { id: number; value: string; weight: string };

const INITIAL_ROWS: Row[] = [
  { id: 1, value: "48", weight: "1" },
  { id: 2, value: "61", weight: "1" },
];

function parse(value: string) {
  return value.trim() === "" ? Number.NaN : Number(value);
}

function isValidGrade(value: number) {
  return value >= LANDING_SCALE.min && value <= LANDING_SCALE.max;
}

export function LandingCalculator() {
  const t = useTranslations("landing-page.calculator");
  const fieldId = useId();
  const [subject, setSubject] = useState(t("default-subject"));
  const [rows, setRows] = useState<Row[]>(INITIAL_ROWS);
  const [nextWeight, setNextWeight] = useState("1");

  const grades: LandingGrade[] = useMemo(
    () =>
      rows
        .map((row) => ({ value: parse(row.value), weight: parse(row.weight) }))
        .filter((g) => isValidGrade(g.value) && g.weight > 0),
    [rows]
  );
  const result = useMemo(
    () => calculateLanding(grades, parse(nextWeight)),
    [grades, nextWeight]
  );

  // Only persist once the visitor changed something, so the sample values
  // never end up in an account unless they ask for it.
  const edited = useRef(false);
  useEffect(() => {
    if (edited.current) saveLandingDraft({ subject, grades });
  }, [subject, grades]);
  const markEdited = () => {
    edited.current = true;
  };

  const updateRow = (id: number, patch: Partial<Row>) => {
    markEdited();
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };
  const addRow = () => {
    markEdited();
    setRows((current) => [
      ...current,
      {
        id: Math.max(0, ...current.map((r) => r.id)) + 1,
        value: "",
        weight: "1",
      },
    ]);
  };
  const removeRow = (id: number) => {
    markEdited();
    setRows((current) => current.filter((row) => row.id !== id));
  };

  const averageText =
    result.average === null ? "--.--" : result.average.toFixed(2);
  const requiredText =
    result.status === "safe" ? "--.--" : result.required.toFixed(2);

  let statusText: string;
  if (result.average === null) statusText = t("status.empty");
  else statusText = result.passing ? t("status.passing") : t("status.failing");

  let needText: string;
  if (result.status === "safe") needText = t("need.safe");
  else if (result.status === "unreachable")
    needText = t("need.unreachable", {
      count: result.extraExams,
      max: LANDING_SCALE.max,
    });
  else needText = t("need.required");

  return (
    <MotionConfig reducedMotion="user">
      <div className="w-full rounded-xl border bg-card text-card-foreground shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
          <label htmlFor={`${fieldId}-subject`} className="sr-only">
            {t("subject")}
          </label>
          <input
            id={`${fieldId}-subject`}
            value={subject}
            onChange={(e) => {
              markEdited();
              setSubject(e.target.value);
            }}
            placeholder={t("subject")}
            maxLength={60}
            className="w-full bg-transparent text-lg font-semibold outline-none placeholder:text-muted-foreground"
          />
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            {LANDING_SCALE.min}–{LANDING_SCALE.max}
          </span>
        </div>

        <div className="p-5 flex flex-col gap-5">
          <ReadoutPanel className="grid grid-cols-2 divide-x">
            <div className="flex flex-col gap-3 p-4">
              <ReadoutLabel>{t("average")}</ReadoutLabel>
              <Digits value={averageText} />
              <span
                className={cn(
                  "text-sm font-medium",
                  result.passing === true && "text-green-400",
                  result.passing === false && "text-red-400",
                  result.passing === null && "text-muted-foreground"
                )}
              >
                {statusText}
              </span>
            </div>
            <div className="flex flex-col gap-3 p-4">
              <ReadoutLabel>{t("next-exam")}</ReadoutLabel>
              <Digits value={requiredText} />
              <span
                className={cn(
                  "text-sm font-medium",
                  result.status === "safe" && "text-green-400",
                  result.status === "unreachable" && "text-red-400",
                  result.status === "required" && "text-muted-foreground"
                )}
              >
                {needText}
              </span>
            </div>
          </ReadoutPanel>

          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-[1fr_6rem_2.5rem] gap-2 px-1 text-xs text-muted-foreground">
              <span>{t("grade")}</span>
              <span>{t("weight")}</span>
            </div>
            <AnimatePresence initial={false}>
              {rows.map((row, index) => {
                const value = parse(row.value);
                const invalid = row.value !== "" && !isValidGrade(value);
                return (
                  <motion.div
                    key={row.id}
                    layout
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.15 }}
                    className="grid grid-cols-[1fr_6rem_2.5rem] gap-2"
                  >
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min={LANDING_SCALE.min}
                      max={LANDING_SCALE.max}
                      value={row.value}
                      aria-label={`${t("grade")} ${index + 1}`}
                      aria-invalid={invalid}
                      onChange={(e) =>
                        updateRow(row.id, { value: e.target.value })
                      }
                      className={cn(
                        "tabular-nums",
                        invalid && "border-red-400 focus-visible:ring-red-400"
                      )}
                    />
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min={0}
                      value={row.weight}
                      aria-label={`${t("weight")} ${index + 1}`}
                      onChange={(e) =>
                        updateRow(row.id, { weight: e.target.value })
                      }
                      className="tabular-nums"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRow(row.id)}
                      aria-label={t("remove")}
                    >
                      <X className="size-4" />
                    </Button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={addRow}
                disabled={rows.length >= 20}
                data-umami-event="Landing Calculator Add Grade"
              >
                <Plus className="size-4 mr-2" />
                {t("add")}
              </Button>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                {t("next-weight")}
                <Input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  value={nextWeight}
                  onChange={(e) => setNextWeight(e.target.value)}
                  className="h-9 w-20 tabular-nums"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {t("scale", {
              min: LANDING_SCALE.min,
              max: LANDING_SCALE.max,
              passing: LANDING_SCALE.passing,
            })}
          </p>
          <Button asChild className="shrink-0">
            <Link
              href="/login?callbackUrl=/home"
              onClick={() => saveLandingDraft({ subject, grades })}
              data-umami-event="Landing Calculator Save"
            >
              {t("save")}
              <ArrowRight className="size-4 ml-2" />
            </Link>
          </Button>
        </div>
      </div>
    </MotionConfig>
  );
}

function Digits({ value }: Readonly<{ value: string }>) {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0.35 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="text-3xl sm:text-4xl"
    >
      <SegmentDigits value={value} />
    </motion.span>
  );
}
