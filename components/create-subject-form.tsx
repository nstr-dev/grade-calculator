"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { DefaultValues, useForm } from "react-hook-form";
import { z } from "zod";

import { useGradebook } from "@/components/gradebook-provider";
import { usePreferences } from "@/components/preferences-provider";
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
import { catchProblem } from "@/lib/problem";
import { setSubjectCategories } from "@/lib/services/subject-category-service";
import { quickCreateSubject } from "@/lib/services/subject-service";
import { addSubjectToast } from "@/lib/toasts";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Asterisk } from "./ui/asterisk";
import { SubjectRoundingField } from "@/components/rounding-select";
import {
  SubjectCategoryFormValue,
  SubjectCategoriesField,
  subjectCategoriesSchema,
} from "./subject-categories-field";
import { Input } from "./ui/input";

export function CreateSubjectForm({
  refresh,
  setOpen,
}: {
  refresh: Function;
  setOpen: Function;
}) {
  const t = useTranslations();
  const preferences = usePreferences().preferences!;
  const [submitting, setSubmitting] = useState(false);
  const gradebookState = useGradebook();

  type FormValues = {
    subject: string;
    showInOverview: boolean;
    rounding: number | null;
    categories: SubjectCategoryFormValue[];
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
    showInOverview: z.boolean().default(true),
    rounding: z.number().positive().nullable().default(null),
    categories: subjectCategoriesSchema(t).default([]),
  });

  const defaultValues: DefaultValues<FormValues> = {
    subject: "",
    showInOverview: true,
    rounding: null,
    categories: [],
  };

  const form = useForm<
    z.input<typeof FormSchema>,
    unknown,
    z.output<typeof FormSchema>
  >({
    resolver: zodResolver(FormSchema),
    defaultValues,
  });

  async function onSubmit(data: z.output<typeof FormSchema>) {
    setSubmitting(true);
    const subject = data.subject;
    const weight = data.showInOverview ? 1 : 0;
    try {
      let insertedId: number | undefined = catchProblem(
        await quickCreateSubject(
          subject,
          weight,
          gradebookState.gradebook?.id,
          data.rounding
        ),
        true
      );

      form.reset(defaultValues);
      form.setFocus("subject");

      if (insertedId && data.categories.length > 0) {
        catchProblem(await setSubjectCategories(insertedId, data.categories), true);
      }

      if (insertedId) {
        addSubjectToast(subject);
        setSubmitting(false);
      }
      refresh();
      if (!preferences.newEntitySheetShouldStayOpen) setOpen(false);
    } catch (e) {
      setSubmitting(false);
    }
  }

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

        <SubjectCategoriesField control={form.control} setValue={form.setValue} />

        <Button
          data-umami-event="Create Subject"
          data-umami-event-subject={form.getValues("subject")}
          data-umami-event-relevant={form.getValues("showInOverview")}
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
