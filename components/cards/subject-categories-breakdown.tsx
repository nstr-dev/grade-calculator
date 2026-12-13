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
import { flattenCategoryAverages } from "@/lib/services/notAsyncLogic";
import { Average, CategoryAverage } from "@/types/types";
import { Check, ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

function CategoryBreakdownRow({
  category,
  nested = false,
}: Readonly<{ category: CategoryAverage; nested?: boolean }>) {
  const t = useTranslations();
  const hasAverage = category.average !== null && category.average !== undefined;
  const wasRounded =
    hasAverage &&
    category.rawAverage !== null &&
    category.rawAverage !== undefined &&
    Math.abs(category.rawAverage - category.average!) > 1e-9;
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
            {truncateText(category.name, 30).text}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("subjects.categories.weight-info", {
              weight: round(category.weight, 2),
              share: round(category.effectiveWeight * 100, 1),
            })}
            {" · "}
            {category.gradeAmount} {t("grades.grades", { count: category.gradeAmount })}
          </span>
        </div>
        {hasAverage ? (
          <div className="flex flex-col items-end">
            <ColoredGrade grade={category.average!} />
            {wasRounded && (
              <span className="text-xs text-muted-foreground">
                {t("subjects.categories.rounded-from", {
                  raw: round(category.rawAverage!, 3),
                })}
              </span>
            )}
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">
            {t("subjects.categories.no-grades")}
          </span>
        )}
      </div>
      {category.children?.map((child) => (
        <CategoryBreakdownRow key={child.categoryId} category={child} nested />
      ))}
    </>
  );
}

export function SubjectCategoriesBreakdown({
  average,
}: Readonly<{ average: Average }>) {
  const t = useTranslations();
  const categories = average.categoryAverages;
  if (!categories || categories.length === 0) return null;
  const finalRounded =
    average.gradeAverage !== null &&
    average.gradeAverage !== undefined &&
    average.rawGradeAverage !== null &&
    average.rawGradeAverage !== undefined &&
    Math.abs(average.rawGradeAverage - average.gradeAverage) > 1e-9;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("subjects.categories.breakdown-title")}</CardTitle>
        <CardDescription>{t("subjects.categories.breakdown-desc")}</CardDescription>
      </CardHeader>
      <CardContent>
        {categories.map((category) => (
          <CategoryBreakdownRow key={category.categoryId} category={category} />
        ))}
        {finalRounded && (
          <p className="text-xs text-muted-foreground pt-2">
            {t("subjects.categories.final-rounded", {
              raw: round(average.rawGradeAverage!, 3),
              rounded: average.gradeAverage!,
            })}
          </p>
        )}
        {!!average.unassignedGradeAmount && (
          <p className="text-xs text-muted-foreground pt-2">
            {t("subjects.categories.unassigned", {
              count: average.unassignedGradeAmount,
            })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

const MAX_TABS = 4;

export function SubjectCategoryTabs({
  average,
  selectedCategoryId,
}: Readonly<{
  average: Average;
  selectedCategoryId?: number;
}>) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const categories = flattenCategoryAverages(average.categoryAverages);
  if (categories.length === 0) return null;

  const tabs = [
    { id: undefined, name: t("subjects.categories.all") },
    ...categories.map((category) => ({ id: category.categoryId, name: category.name })),
  ];
  const select = (id?: number) =>
    window.history.pushState(
      null,
      "",
      id === undefined ? `/subject/${average.subjectId}` : `?category=${id}`
    );

  if (categories.length > MAX_TABS) {
    const selected = tabs.find((tab) => tab.id === selectedCategoryId) ?? tabs[0];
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
            <CommandInput placeholder={t("subjects.categories.search")} />
            <CommandList>
              <CommandEmpty>{t("subjects.categories.none-found")}</CommandEmpty>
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
                        tab.id === selectedCategoryId ? "opacity-100" : "opacity-0"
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
          aria-current={tab.id === selectedCategoryId ? "page" : undefined}
          className={cn(
            "px-3 py-1.5 text-sm font-medium whitespace-nowrap rounded-md text-muted-foreground transition-colors hover:text-foreground",
            tab.id === selectedCategoryId && "bg-background text-foreground shadow-sm"
          )}
        >
          {truncateText(tab.name, 20).text}
        </button>
      ))}
    </nav>
  );
}
