"use client";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { SubjectCategory } from "@/db/schema";
import { catchProblem } from "@/lib/problem";
import { leafCategoryLabel, leafCategories } from "@/lib/services/notAsyncLogic";
import { getCategoriesBySubject } from "@/lib/services/subject-category-service";
import { cn, round } from "@/lib/utils";
import { CalculatorIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useWatch } from "react-hook-form";
import { Asterisk } from "./ui/asterisk";

export function CategorySelectField({
  control,
  setValue,
  subjectId,
  onCategoriesLoaded,
  onCategorySelected,
}: Readonly<{
  control: any;
  setValue: (
    name: "category",
    value: number,
    options?: { shouldValidate?: boolean }
  ) => void;
  subjectId?: number;
  onCategoriesLoaded: (categories: SubjectCategory[]) => void;
  onCategorySelected?: (category: SubjectCategory) => void;
}>) {
  const t = useTranslations();
  const [categories, setCategories] = useState<SubjectCategory[]>([]);
  const watchedSubjectId: number | undefined = useWatch({
    control,
    name: "subject",
  });
  const effectiveSubjectId = subjectId ?? watchedSubjectId;
  const currentCategory: number | null | undefined = useWatch({
    control,
    name: "category",
  });

  const selectCategory = (category: SubjectCategory) => {
    setValue("category", category.id, { shouldValidate: true });
    onCategorySelected?.(category);
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const loaded: SubjectCategory[] = effectiveSubjectId
        ? catchProblem(await getCategoriesBySubject(effectiveSubjectId)) ?? []
        : [];
      if (cancelled) return;
      setCategories(loaded);
      onCategoriesLoaded(loaded);
      const loadedLeaves = leafCategories(loaded);
      if (loadedLeaves.length === 1 && !currentCategory)
        selectCategory(loadedLeaves[0]);
    };
    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveSubjectId]);

  if (categories.length === 0) return null;
  const parentById = new Map(categories.map((category) => [category.id, category]));
  const leaves = leafCategories(categories);

  return (
    <FormField
      control={control}
      name="category"
      render={({ field }) => (
        <FormItem>
          <FormLabel>
            {t("subjects.categories.select")}
            <Asterisk className="ml-1" />
          </FormLabel>
          <FormControl>
            <div className="flex flex-row flex-wrap gap-2" role="radiogroup">
              {leaves.map((category) => {
                const parent = category.parent_fk
                  ? parentById.get(category.parent_fk)
                  : undefined;
                const label = leafCategoryLabel(category, categories);
                const weight = parent
                  ? (parent.weight * category.weight) / 100
                  : category.weight;
                return (
                <Button
                  key={category.id}
                  type="button"
                  role="radio"
                  aria-checked={field.value === category.id}
                  variant={field.value === category.id ? "default" : "outline"}
                  className={cn("grow min-w-0 max-w-full")}
                  title={label}
                  onClick={() => selectCategory(category)}
                >
                  {category.use_points && (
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
