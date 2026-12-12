"use client";
import { GradeWeightBadge } from "@/components/grade-weight-badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Highlight } from "@/components/ui/card-stack";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { DetailRow } from "@/components/ui/detail-row";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  calculateLanding,
  DEFAULT_LANDING_SCALE,
  doesLandingGradePass,
  isInScale,
  isSameScale,
  isValidScale,
  LandingGrade,
  LandingResult,
  LandingScale,
  saveLandingDraft,
} from "@/lib/landing-calculator";
import { cn, round } from "@/lib/utils";
import { templates } from "@/templates";
import {
  ArrowRight,
  Check,
  ChevronsUpDown,
  PencilLine,
  Plus,
  RulerIcon,
  Trash2,
  WeightIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { FormEvent, useEffect, useId, useMemo, useRef, useState } from "react";

type Row = LandingGrade & { id: number };

// Positions on the scale (0 = worst, 1 = best) for the sample grades, so they
// still make sense when the visitor picks another grading system.
const SAMPLES = [
  { position: 0.48, weight: 1 },
  { position: 0.61, weight: 2 },
];

const SCALE_TEMPLATES = templates
  .map((template) => ({
    id: template.id,
    icon: template.icon,
    title: template.title,
    scale: {
      min: template.minimumGrade!,
      max: template.maximumGrade!,
      passing: template.passingGrade!,
      inverse: template.passingInverse ?? false,
    },
  }))
  .filter((template) => isValidScale(template.scale));

function sampleRows(scale: LandingScale): Row[] {
  const step = scale.max - scale.min > 20 ? 1 : 0.1;
  return SAMPLES.map((sample, index) => {
    const position = scale.inverse ? 1 - sample.position : sample.position;
    const value = scale.min + position * (scale.max - scale.min);
    return {
      id: index + 1,
      value: round(Math.round(value / step) * step, 1),
      weight: sample.weight,
    };
  });
}

function parse(value: string) {
  return value.trim() === "" ? Number.NaN : Number(value);
}

type ScaleFields = Record<"min" | "max" | "passing", string> & {
  inverse: boolean;
};

function toFields(scale: LandingScale): ScaleFields {
  return {
    min: String(scale.min),
    max: String(scale.max),
    passing: String(scale.passing),
    inverse: scale.inverse,
  };
}

export function LandingCalculator() {
  const t = useTranslations();
  const tc = useTranslations("landing-page.calculator");
  const fieldId = useId();

  const [subject, setSubject] = useState(tc("default-subject"));
  const [scaleFields, setScaleFields] = useState<ScaleFields>(
    toFields(DEFAULT_LANDING_SCALE)
  );
  // Last valid scale, used while the visitor is still typing a new one.
  const [scale, setScale] = useState(DEFAULT_LANDING_SCALE);
  const [rows, setRows] = useState<Row[]>(() =>
    sampleRows(DEFAULT_LANDING_SCALE)
  );
  const [newGrade, setNewGrade] = useState("");
  const [newWeight, setNewWeight] = useState("");
  const [gradeError, setGradeError] = useState(false);
  const [nextWeight, setNextWeight] = useState("");
  const [templateOpen, setTemplateOpen] = useState(false);

  const parsedScale: LandingScale = {
    min: parse(scaleFields.min),
    max: parse(scaleFields.max),
    passing: parse(scaleFields.passing),
    inverse: scaleFields.inverse,
  };
  const scaleValid = isValidScale(parsedScale);

  const grades: LandingGrade[] = useMemo(
    () => rows.map(({ value, weight }) => ({ value, weight })),
    [rows]
  );
  const simulatedWeight = parse(nextWeight) > 0 ? parse(nextWeight) : 1;
  const result = calculateLanding(grades, simulatedWeight, scale);
  const countedGrades = grades.filter((g) => isInScale(g.value, scale)).length;

  // Only persist once the visitor changed something, so the sample values
  // never end up in an account unless they ask for it.
  const edited = useRef(false);
  const gradesEdited = useRef(false);
  useEffect(() => {
    if (edited.current)
      saveLandingDraft({
        subject,
        grades: gradesEdited.current ? grades : [],
        scale,
      });
  }, [subject, grades, scale]);
  const markEdited = () => {
    edited.current = true;
  };

  const updateScale = (patch: Partial<ScaleFields>) => {
    markEdited();
    const fields = { ...scaleFields, ...patch };
    setScaleFields(fields);
    const next: LandingScale = {
      min: parse(fields.min),
      max: parse(fields.max),
      passing: parse(fields.passing),
      inverse: fields.inverse,
    };
    if (!isValidScale(next)) return;
    setScale(next);
    // Move the sample grades along until the visitor enters their own.
    if (!gradesEdited.current) setRows(sampleRows(next));
  };

  const addGrade = (event: FormEvent) => {
    event.preventDefault();
    const value = parse(newGrade);
    const weight = parse(newWeight) > 0 ? parse(newWeight) : 1;
    if (!Number.isFinite(value) || !isInScale(value, scale)) {
      setGradeError(true);
      return;
    }
    markEdited();
    gradesEdited.current = true;
    setRows((current) => [
      ...current,
      { id: Math.max(0, ...current.map((r) => r.id)) + 1, value, weight },
    ]);
    setNewGrade("");
    setNewWeight("");
    setGradeError(false);
  };

  const removeRow = (id: number) => {
    markEdited();
    gradesEdited.current = true;
    setRows((current) => current.filter((row) => row.id !== id));
  };

  const activeTemplate = SCALE_TEMPLATES.find(
    (template) => scaleValid && isSameScale(template.scale, parsedScale)
  );

  const subjectColor = passingColor(result.passing);

  return (
    <Card className="w-full">
      <CardHeader>
        <label className="-mx-2 flex cursor-text items-center gap-2 rounded-md border border-dashed border-muted-foreground/50 px-2 py-1.5 transition-colors hover:border-solid hover:bg-muted/50 focus-within:border-solid focus-within:ring-2 focus-within:ring-ring">
          <span className="sr-only">{tc("subject")}</span>
          <input
            value={subject}
            onChange={(e) => {
              markEdited();
              setSubject(e.target.value);
            }}
            placeholder={tc("subject")}
            maxLength={60}
            className="w-full min-w-0 bg-transparent text-2xl font-semibold leading-none tracking-tight outline-none placeholder:text-muted-foreground"
          />
          <PencilLine className="size-4 shrink-0 text-muted-foreground" />
        </label>
        <CardDescription>{tc("description")}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <h2>
          {t.rich("grades.simulatedWeight-label", {
            weight: highlighted(simulatedWeight),
          })}
        </h2>

        <RequiredGradeCard
          subject={subject.trim() || tc("default-subject")}
          gradeCount={countedGrades}
          result={result}
          scale={scale}
        />

        <DetailRow
          title={tc("average")}
          value={
            result.average === null ? (
              <span className="text-muted-foreground">-</span>
            ) : (
              <span className={subjectColor}>{round(result.average, 2)}</span>
            )
          }
        />

        <form onSubmit={addGrade} className="flex flex-col gap-2">
          <div className="flex gap-3">
            <Input
              type="number"
              inputMode="decimal"
              step="any"
              value={newGrade}
              onChange={(e) => {
                setNewGrade(e.target.value);
                setGradeError(false);
              }}
              placeholder={t("grades.add-placeholder")}
              aria-label={t("grades.grade")}
              aria-invalid={gradeError}
              className={cn(
                gradeError && "border-red-400 focus-visible:ring-red-400"
              )}
            />
            <Input
              type="number"
              inputMode="decimal"
              step="any"
              min={0}
              value={newWeight}
              onChange={(e) => setNewWeight(e.target.value)}
              placeholder={t("grades.weight")}
              aria-label={t("grades.weight")}
              className="w-28 shrink-0"
            />
          </div>
          {gradeError && (
            <span className="text-red-400 text-xs">
              {tc("grade-range", { min: scale.min, max: scale.max })}
            </span>
          )}
          <Button
            type="submit"
            variant="secondary"
            disabled={rows.length >= 20}
            data-umami-event="Landing Calculator Add Grade"
          >
            <Plus className="size-4 mr-2" />
            {t("grades.add")}
          </Button>
        </form>

        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("grades.grade")}</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">{t("grades.actions.title")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={2} className="h-24 text-center">
                    {t("grades.notfound")}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => {
                  const inScale = isInScale(row.value, scale);
                  return (
                    <TableRow key={row.id}>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              !inScale && "text-muted-foreground line-through",
                              inScale &&
                                (doesLandingGradePass(row.value, scale)
                                  ? "text-green-400"
                                  : "text-red-400")
                            )}
                            title={
                              inScale
                                ? undefined
                                : tc("grade-range", {
                                    min: scale.min,
                                    max: scale.max,
                                  })
                            }
                          >
                            {row.value}
                          </span>
                          <GradeWeightBadge weight={row.weight} />
                        </span>
                      </TableCell>
                      <TableCell className="py-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeRow(row.id)}
                          aria-label={t("grades.actions.delete")}
                          className="hover:text-red-400"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <Accordion type="single" className="[&>div]:border-none" collapsible>
          <AccordionItem value="adv-opt">
            <AccordionTrigger>
              {t("required-grades.advanced-options")}
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-5">
              <div className="flex flex-col gap-3 p-2">
                <div className="flex flex-row items-center gap-2">
                  <RulerIcon className="size-4 text-muted-foreground" />
                  <Label>{tc("scale-title")}</Label>
                </div>
                <CardDescription>{tc("scale-description")}</CardDescription>
                <Popover open={templateOpen} onOpenChange={setTemplateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={templateOpen}
                      className="justify-between"
                    >
                      <span className="flex gap-2 items-center">
                        {activeTemplate ? (
                          <>
                            <span className="text-muted-foreground flex items-center">
                              {activeTemplate.icon}
                            </span>
                            {activeTemplate.title}
                          </>
                        ) : (
                          <span className="text-muted-foreground">
                            {t("onboarding.templates.select-prompt")}
                          </span>
                        )}
                      </span>
                      <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0" align="start">
                    <Command>
                      <CommandInput
                        placeholder={t("onboarding.templates.select-prompt")}
                      />
                      <CommandList>
                        <CommandEmpty>-</CommandEmpty>
                        <CommandGroup>
                          {SCALE_TEMPLATES.map((template) => (
                            <CommandItem
                              key={template.id}
                              value={template.title}
                              onSelect={() => {
                                updateScale(toFields(template.scale));
                                setTemplateOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 size-4",
                                  activeTemplate?.id === template.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              <span className="flex gap-2 items-center">
                                <span className="text-muted-foreground flex items-center">
                                  {template.icon}
                                </span>
                                {template.title}
                              </span>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
                <div className="grid grid-cols-3 gap-3">
                  {(
                    [
                      ["min", "preferences.minimum-grade"],
                      ["max", "preferences.maximum-grade"],
                      ["passing", "preferences.passing-grade"],
                    ] as const
                  ).map(([key, label]) => (
                    <div key={key} className="flex flex-col gap-2">
                      <Label
                        htmlFor={`${fieldId}-${key}`}
                        className="text-xs text-muted-foreground"
                      >
                        {t(label)}
                      </Label>
                      <Input
                        id={`${fieldId}-${key}`}
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={scaleFields[key]}
                        aria-invalid={!scaleValid}
                        onChange={(e) => updateScale({ [key]: e.target.value })}
                        className={cn(
                          !scaleValid &&
                            "border-red-400 focus-visible:ring-red-400"
                        )}
                      />
                    </div>
                  ))}
                </div>
                {!scaleValid && (
                  <span className="text-red-400 text-xs">
                    {tc("invalid-scale")}
                  </span>
                )}
                <div className="flex flex-row items-center justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <Label htmlFor={`${fieldId}-inverse`}>
                      {t("preferences.passing-inverse")}
                    </Label>
                    <CardDescription>
                      {t("preferences.passing-inverse-description")}
                    </CardDescription>
                  </div>
                  <Switch
                    id={`${fieldId}-inverse`}
                    checked={scaleFields.inverse}
                    onCheckedChange={(inverse) => updateScale({ inverse })}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-3 p-2">
                <div className="flex flex-row items-center gap-2">
                  <WeightIcon className="size-4 text-muted-foreground" />
                  <Label htmlFor={`${fieldId}-weight`}>
                    {t("required-grades.simulated-weight")}
                  </Label>
                </div>
                <CardDescription>
                  {t("grades.simulatedWeight-description")}
                </CardDescription>
                <div className="flex flex-row gap-3 max-w-full">
                  <Input
                    id={`${fieldId}-weight`}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min={0}
                    value={nextWeight}
                    onChange={(e) => setNextWeight(e.target.value)}
                    placeholder={t("required-grades.simulated-weight")}
                  />
                  <Button
                    variant="outline"
                    className="flex-shrink-0"
                    onClick={() => setNextWeight("")}
                  >
                    {t("actions.reset")}
                  </Button>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>

      <CardFooter>
        <Button asChild variant="secondary" className="w-full">
          <Link
            href="/login?callbackUrl=/home"
            onClick={() => saveLandingDraft({ subject, grades, scale })}
            data-umami-event="Landing Calculator Save"
          >
            {tc("save")}
            <ArrowRight className="size-4 ml-2" />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

function passingColor(passing: boolean | null) {
  if (passing === null) return "text-muted-foreground";
  return passing ? "text-green-400" : "text-red-400";
}

function highlighted(value: number) {
  return function HighlightedValue() {
    return <Highlight colorName="yellow">{value}</Highlight>;
  };
}

function overflowText(result: LandingResult, scale: LandingScale) {
  const best = scale.inverse ? scale.min : scale.max;
  if (result.extraExams > 10) return ` + ${result.extraExams} × ${best}`;
  return ` + ${best}`.repeat(result.extraExams);
}

function RequiredGradeCard({
  subject,
  gradeCount,
  result,
  scale,
}: Readonly<{
  subject: string;
  gradeCount: number;
  result: LandingResult;
  scale: LandingScale;
}>) {
  const t = useTranslations();
  const best = scale.inverse ? scale.min : scale.max;
  const showSign = result.status !== "safe" && result.required !== best;
  const sign = scale.inverse
    ? t("generic.less-than")
    : t("generic.greater-than");

  return (
    <Card>
      <CardHeader>
        <h2>
          <b className={cn("mr-2", passingColor(result.passing))}>{subject}</b>
          <Badge variant="secondary">
            {gradeCount} {t("grades.grades", { count: gradeCount })}
          </Badge>
        </h2>
      </CardHeader>
      <CardContent>
        <p className="text-2xl text-muted-foreground">
          {showSign && <span className="text-4xl">{sign}</span>}
          <b className="text-5xl text-foreground">{round(result.required, 2)}</b>
          {overflowText(result, scale)}
          <br />
          {result.status === "safe"
            ? t("required-grades.passed")
            : t("required-grades.required")}
        </p>
      </CardContent>
    </Card>
  );
}
