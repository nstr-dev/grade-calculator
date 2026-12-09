"use client";
import { ColoredGrade } from "@/components/colored-grade";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn, round, truncateText } from "@/lib/utils";
import { flattenPartAverages } from "@/lib/services/notAsyncLogic";
import { Average, PartAverage } from "@/types/types";
import { Check, ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

function PartBreakdownRow({
  part,
  nested = false,
}: Readonly<{ part: PartAverage; nested?: boolean }>) {
  const t = useTranslations();
  const hasAverage = part.average !== null && part.average !== undefined;
  const wasRounded =
    hasAverage &&
    part.rawAverage !== null &&
    part.rawAverage !== undefined &&
    Math.abs(part.rawAverage - part.average!) > 1e-9;
  return (
    <>
      <div
        className={cn(
          "flex flex-row justify-between items-center w-full py-2 border-b gap-2",
          nested && "pl-4"
        )}
      >
        <div className="flex flex-col">
          <span className={cn("text-sm", !nested && "font-medium")}>
            {truncateText(part.name, 30).text}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("subjects.parts.weight-info", {
              weight: round(part.weight, 2),
              share: round(part.effectiveWeight * 100, 1),
            })}
            {" · "}
            {part.gradeAmount} {t("grades.grades", { count: part.gradeAmount })}
          </span>
        </div>
        {hasAverage ? (
          <div className="flex flex-col items-end">
            <ColoredGrade grade={part.average!} />
            {wasRounded && (
              <span className="text-xs text-muted-foreground">
                {t("subjects.parts.rounded-from", {
                  raw: round(part.rawAverage!, 3),
                })}
              </span>
            )}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">
            {t("subjects.parts.no-grades")}
          </span>
        )}
      </div>
      {part.children?.map((child) => (
        <PartBreakdownRow key={child.partId} part={child} nested />
      ))}
    </>
  );
}

export function SubjectPartsBreakdown({
  average,
}: Readonly<{ average: Average }>) {
  const t = useTranslations();
  const parts = average.partAverages;
  if (!parts || parts.length === 0) return null;
  const finalRounded =
    average.gradeAverage !== null &&
    average.gradeAverage !== undefined &&
    average.rawGradeAverage !== null &&
    average.rawGradeAverage !== undefined &&
    Math.abs(average.rawGradeAverage - average.gradeAverage) > 1e-9;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("subjects.parts.breakdown-title")}</CardTitle>
        <CardDescription>{t("subjects.parts.breakdown-desc")}</CardDescription>
      </CardHeader>
      <CardContent>
        {parts.map((part) => (
          <PartBreakdownRow key={part.partId} part={part} />
        ))}
        {finalRounded && (
          <p className="text-xs text-muted-foreground pt-2">
            {t("subjects.parts.final-rounded", {
              raw: round(average.rawGradeAverage!, 3),
              rounded: average.gradeAverage!,
            })}
          </p>
        )}
        {!!average.unassignedGradeAmount && (
          <p className="text-xs text-muted-foreground pt-2">
            {t("subjects.parts.unassigned", {
              count: average.unassignedGradeAmount,
            })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

const MAX_TABS = 4;

export function SubjectPartTabs({
  average,
  selectedPartId,
}: Readonly<{
  average: Average;
  selectedPartId?: number;
}>) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const parts = flattenPartAverages(average.partAverages);
  if (parts.length === 0) return null;

  const tabs = [
    { id: undefined, name: t("subjects.parts.all") },
    ...parts.map((part) => ({ id: part.partId, name: part.name })),
  ];
  const select = (id?: number) =>
    window.history.pushState(
      null,
      "",
      id === undefined ? `/subject/${average.subjectId}` : `?part=${id}`
    );

  if (parts.length > MAX_TABS) {
    const selected = tabs.find((tab) => tab.id === selectedPartId) ?? tabs[0];
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="flex w-full 2xl:w-64 max-w-[90vw] mx-auto mb-3 justify-between">
            <span className="truncate">{selected.name}</span>
            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-0" align="start">
          <Command>
            <CommandInput placeholder={t("subjects.parts.search")} />
            <CommandList>
              <CommandEmpty>{t("subjects.parts.none-found")}</CommandEmpty>
              <CommandGroup>
                {tabs.map((tab) => (
                  <CommandItem
                    key={tab.id ?? "all"}
                    value={tab.name}
                    onSelect={() => {
                      select(tab.id);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 size-4",
                        tab.id === selectedPartId ? "opacity-100" : "opacity-0"
                      )}
                    />
                    {truncateText(tab.name, 30).text}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <nav className="grid grid-flow-col auto-cols-[1fr] gap-1 p-1 mb-3 mx-auto w-full 2xl:w-fit max-w-[90vw] overflow-x-auto rounded-lg bg-muted [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {tabs.map((tab) => (
        <button
          type="button"
          key={tab.id ?? "all"}
          onClick={() => select(tab.id)}
          aria-current={tab.id === selectedPartId ? "page" : undefined}
          className={cn(
            "px-3 py-1.5 text-sm font-medium whitespace-nowrap rounded-md text-muted-foreground transition-colors hover:text-foreground",
            tab.id === selectedPartId && "bg-background text-foreground shadow-sm"
          )}
        >
          {truncateText(tab.name, 20).text}
        </button>
      ))}
    </nav>
  );
}
