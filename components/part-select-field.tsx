"use client";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { SubjectPart } from "@/db/schema";
import { catchProblem } from "@/lib/problem";
import { leafPartLabel, leafParts } from "@/lib/services/notAsyncLogic";
import { getPartsBySubject } from "@/lib/services/subject-part-service";
import { cn, round } from "@/lib/utils";
import { CalculatorIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useWatch } from "react-hook-form";
import { Asterisk } from "./ui/asterisk";

export function PartSelectField({
  control,
  setValue,
  subjectId,
  onPartsLoaded,
  onPartSelected,
}: Readonly<{
  control: any;
  setValue: (
    name: "part",
    value: number,
    options?: { shouldValidate?: boolean }
  ) => void;
  subjectId?: number;
  onPartsLoaded: (parts: SubjectPart[]) => void;
  onPartSelected?: (part: SubjectPart) => void;
}>) {
  const t = useTranslations();
  const [parts, setParts] = useState<SubjectPart[]>([]);
  const watchedSubjectId: number | undefined = useWatch({
    control,
    name: "subject",
  });
  const effectiveSubjectId = subjectId ?? watchedSubjectId;
  const currentPart: number | null | undefined = useWatch({
    control,
    name: "part",
  });

  const selectPart = (part: SubjectPart) => {
    setValue("part", part.id, { shouldValidate: true });
    onPartSelected?.(part);
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const loaded: SubjectPart[] = effectiveSubjectId
        ? catchProblem(await getPartsBySubject(effectiveSubjectId)) ?? []
        : [];
      if (cancelled) return;
      setParts(loaded);
      onPartsLoaded(loaded);
      const loadedLeaves = leafParts(loaded);
      if (loadedLeaves.length === 1 && !currentPart)
        selectPart(loadedLeaves[0]);
    };
    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveSubjectId]);

  if (parts.length === 0) return null;
  const parentById = new Map(parts.map((part) => [part.id, part]));
  const leaves = leafParts(parts);

  return (
    <FormField
      control={control}
      name="part"
      render={({ field }) => (
        <FormItem>
          <FormLabel>
            {t("subjects.parts.select")}
            <Asterisk className="ml-1" />
          </FormLabel>
          <FormControl>
            <div className="flex flex-row flex-wrap gap-2" role="radiogroup">
              {leaves.map((part) => {
                const parent = part.parent_fk
                  ? parentById.get(part.parent_fk)
                  : undefined;
                const label = leafPartLabel(part, parts);
                const weight = parent
                  ? (parent.weight * part.weight) / 100
                  : part.weight;
                return (
                <Button
                  key={part.id}
                  type="button"
                  role="radio"
                  aria-checked={field.value === part.id}
                  variant={field.value === part.id ? "default" : "outline"}
                  className={cn("grow min-w-0 max-w-full")}
                  title={label}
                  onClick={() => selectPart(part)}
                >
                  {part.use_points && (
                    <CalculatorIcon className="size-4 mr-1 shrink-0 opacity-70" />
                  )}
                  <span className="flex min-w-0 items-baseline leading-tight">
                    <span className="truncate">{label}</span>
                    <span className="ml-1 shrink-0 text-xs opacity-70">
                      {round(weight, 2)}%
                    </span>
                  </span>
                </Button>
                );
              })}
            </div>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
