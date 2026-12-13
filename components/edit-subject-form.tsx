"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { DefaultValues, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Highlight } from "@/components/ui/card-stack";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { LoadingSpinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Grade, Subject } from "@/db/schema";
import { catchProblem } from "@/lib/problem";
import {
  getCategoriesBySubject,
  setSubjectCategories,
} from "@/lib/services/subject-category-service";
import { getGradesBySubject } from "@/lib/services/grade-service";
import { updateSubject } from "@/lib/services/subject-service";
import { editSubjectToast } from "@/lib/toasts";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Asterisk } from "./ui/asterisk";
import { SubjectRoundingField } from "@/components/rounding-select";
import {
  SubjectCategoryFormValue,
  SubjectCategoriesField,
  categoriesToFormValues,
  subjectCategoriesSchema,
} from "./subject-categories-field";
import { Input } from "./ui/input";

export function EditSubjectForm({
  refresh,
  setOpen,
  originalSubject,
}: {
  refresh: Function;
  setOpen: Function;
  originalSubject: Subject | undefined;
}) {
  const t = useTranslations();
  const [submitting, setSubmitting] = useState(false);

  type FormValues = {
    subject: string;
    showInOverview: boolean;
    rounding: number | null;
    categories: SubjectCategoryFormValue[];
    assignExistingTo: number;
  };

  const FormSchema = z.object({
    subject: z
      .string({
      error: (issue) =>
        issue.input === undefined ? t("errors.required") : undefined,
    })
      .trim()
      .min(1, { message: t("errors.required") })
      .max(255),
    showInOverview: z.boolean(),
    rounding: z.number().positive().nullable(),
    categories: subjectCategoriesSchema(t),
    assignExistingTo: z.number().int().min(0),
  });

  const defaultValues: DefaultValues<FormValues> = {
    subject: originalSubject?.name || "",
    showInOverview: originalSubject?.weight === 1,
    rounding: originalSubject?.rounding ?? null,
    categories: [],
    assignExistingTo: 0,
  };

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues,
  });

  async function onSubmit(data: z.infer<typeof FormSchema>) {
    setSubmitting(true);
    const weight = data.showInOverview ? 1 : 0;
    let newSubject = {
      ...originalSubject,
      name: data.subject,
      weight,
      rounding: data.rounding,
    } as Subject;
    let subjectName: string = catchProblem(await updateSubject(newSubject));
    if (subjectName && originalSubject?.id) {
      catchProblem(await setSubjectCategories(
          originalSubject.id,
          data.categories,
          data.assignExistingTo
        ));
    }

    form.reset(defaultValues);
    form.setFocus("subject");
    if (subjectName) {
      editSubjectToast(subjectName);
      setSubmitting(false);
    }
    refresh();

    setOpen(false);
  }

  const [unassignedGradeCount, setUnassignedGradeCount] = useState(0);
  const [gradeCountByCategory, setGradeCountByCategory] = useState<
    Record<number, number>
  >({});

  useEffect(() => {
    const loadCategories = async () => {
      if (!originalSubject?.id) return;
      const [categories, grades] = await Promise.all([
        getCategoriesBySubject(originalSubject.id),
        getGradesBySubject(originalSubject.id),
      ]);
      const loadedGrades: Grade[] = catchProblem(grades) ?? [];
      setUnassignedGradeCount(
        loadedGrades.filter((grade) => grade.category_fk === null).length
      );
      const counts: Record<number, number> = {};
      for (const grade of loadedGrades) {
        if (grade.category_fk !== null)
          counts[grade.category_fk] = (counts[grade.category_fk] ?? 0) + 1;
      }
      setGradeCountByCategory(counts);
      const loadedCategories = catchProblem(categories);
      if (!loadedCategories) return;
      form.setValue("categories", categoriesToFormValues(loadedCategories));
    };
    void loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 m-5">
        <FormField
          control={form.control}
          name="subject"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("subjects.subject")}
                <Asterisk className="ml-1" />
              </FormLabel>
              <FormControl>
                <Input placeholder={t("subjects.add-placeholder")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="showInOverview"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center gap-1 justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">
                  {t("subjects.relevance.title")}
                </FormLabel>
                <FormDescription>
                  {field.value
                    ? t.rich("subjects.relevance.description-included", {
                        highlight: (children) => (
                          <Highlight colorName="green">{children}</Highlight>
                        ),
                      })
                    : t.rich("subjects.relevance.description-excluded", {
                        highlight: (children) => (
                          <Highlight colorName="red">{children}</Highlight>
                        ),
                      })}
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        <SubjectRoundingField control={form.control} />

        <SubjectCategoriesField
          control={form.control}
          setValue={form.setValue}
          unassignedGradeCount={unassignedGradeCount}
          gradeCountByCategory={gradeCountByCategory}
        />

        <Button
          data-umami-event="Edit Subject"
          className="w-full"
          type="submit"
          disabled={submitting}
        >
          {submitting ? <LoadingSpinner /> : t("actions.submit")}
        </Button>
      </form>
    </Form>
  );
}
