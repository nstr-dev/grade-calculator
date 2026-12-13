"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarIcon, Check, ChevronsUpDown } from "lucide-react";
import { DefaultValues, useForm } from "react-hook-form";
import { z } from "zod";

import { useGradebook } from "@/components/gradebook-provider";
import { PointToGradeCalculator } from "@/components/point-to-grade-calculator";
import { usePreferences } from "@/components/preferences-provider";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { LoadingSpinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { TimePicker } from "@/components/ui/time-picker";
import { Grade, Subject, SubjectCategory } from "@/db/schema";
import { catchProblem } from "@/lib/problem";
import { updateGrade } from "@/lib/services/grade-service";
import { getAllSubjects } from "@/lib/services/subject-service";
import { editGradeToast } from "@/lib/toasts";
import {
  cn,
  getDateOrDateTimeLong,
  getDefaultPreferences,
  truncateText,
} from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Asterisk } from "./ui/asterisk";
import { CategorySelectField } from "./category-select-field";
import { Input } from "./ui/input";
import { ScrollArea } from "./ui/scroll-area";

export function EditGradeForm({
  refresh,
  setDrawerOpen,
  originalGrade,
}: {
  refresh: Function;
  setDrawerOpen: Function;
  originalGrade: Grade | undefined;
}) {
  const t = useTranslations();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<Date | undefined>();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [subjectCategories, setSubjectCategories] = useState<SubjectCategory[]>([]);
  const [defaultMaxPoints, setDefaultMaxPoints] = useState<number | null>();

  const [showPointCalc, setShowPointCalc] = useState<boolean>(false);

  const maxLengthDescription = 255;

  const preferences = usePreferences().preferences;
  const defaultPreferences = getDefaultPreferences();
  const gradebookState = useGradebook();

  useEffect(() => {
    const fetchData = async () => {
      if (!gradebookState.gradebook?.id) return;
      try {
        setLoading(true);
        const data = catchProblem(
          await getAllSubjects(gradebookState.gradebook?.id)
        );
        setSubjects([...data]);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [gradebookState.gradebook?.id]);

  const FormSchema = z.object({
    subject: z.number({
      error: (issue) =>
        issue.input === undefined ? t("errors.required") : undefined,
    }),
    grade: z
      .number({
        error: (issue) =>
          issue.input === undefined ? t("errors.required") : t("errors.invalid-type.number"),
      })
      .gte(preferences?.minimumGrade ?? defaultPreferences.minimumGrade!)
      .lte(preferences?.maximumGrade ?? defaultPreferences.maximumGrade!),
    weight: z
      .number({
        error: (issue) =>
          issue.input === undefined ? undefined : t("errors.invalid-type.number"),
      })
      .gte(0),
    date: z.date(),
    description: z.string().trim().max(maxLengthDescription).optional(),
    category: z.number().nullable().optional(),
  });

  type FormValues = z.infer<typeof FormSchema>;
  const defaultValues: DefaultValues<FormValues> = {
    subject: originalGrade?.subject_fk ?? 0,
    grade: originalGrade?.value ?? 0,
    weight: originalGrade?.weight ?? 1,
    date: originalGrade?.date ?? new Date(),
    description: originalGrade?.description ?? undefined,
    category: originalGrade?.category_fk ?? null,
  };

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
  });

  async function onSubmit(data: z.infer<typeof FormSchema>) {
    if (subjectCategories.length > 0 && !data.category) {
      form.setError("category", { message: t("subjects.categories.select-required") });
      return;
    }
    setSubmitting(true);
    const grade: Grade = {
      date: data.date ?? new Date(),
      weight: data.weight ?? 1,
      value: data.grade,
      subject_fk: data.subject,
      category_fk: subjectCategories.length > 0 ? data.category ?? null : null,
      id: originalGrade?.id!,
      userId: originalGrade?.userId!,
      description: data.description ?? null,
      gradebook_fk: originalGrade?.gradebook_fk!,
    };

    let newGradeId = catchProblem(await updateGrade(grade));
    if (newGradeId) {
      setSubmitting(false);
      editGradeToast(
        grade,
        subjects.find((subject) => subject.id === data.subject)?.name ?? ""
      );
    }
    refresh();
    setDrawerOpen(false);
  }

  useEffect(() => {
    form.reset(defaultValues as any);
    setDate(defaultValues.date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 m-5">
        <FormField
          control={form.control}
          name="subject"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>
                {t("subjects.subject")}
                <Asterisk className="ml-1" />
              </FormLabel>
              <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger disabled asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      disabled={loading}
                      className={cn(
                        "w-full justify-between",
                        !field.value && "text-muted-foreground"
                      )}
                    >
                      {loading && (
                        <div className="flex flex-row gap-2 items-center">
                          <LoadingSpinner />
                          Loading...
                        </div>
                      )}
                      {field.value
                        ? truncateText(
                            subjects.find(
                              (subject) => subject.id === field.value
                            )?.name ?? "",
                            35
                          ).text
                        : loading
                        ? null
                        : t("subjects.select-subject")}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </FormControl>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0">
                  <Command>
                    <CommandInput placeholder={t("subjects.search")} />
                    <ScrollArea className="h-fit max-h-[50vh] overflow-auto">
                      <CommandList className="max-h-none overflow-visible">
                        <CommandGroup>
                        {subjects.length === 0 ? (
                          <CommandItem disabled>
                            {t("subjects.notfound")}
                          </CommandItem>
                        ) : (
                          subjects.map((subject) => (
                            <CommandItem
                              value={subject.name!}
                              key={subject.id}
                              onSelect={() => {
                                if (form.getValues("subject") !== subject.id)
                                  form.setValue("category", null);
                                form.setValue("subject", subject.id!);
                                setOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  subject.id === field.value
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {truncateText(subject.name!, 35).text}
                            </CommandItem>
                          ))
                        )}
                        </CommandGroup>
                      </CommandList>
                    </ScrollArea>
                  </Command>
                </PopoverContent>
              </Popover>
              <FormMessage />
            </FormItem>
          )}
        />

        <CategorySelectField
          control={form.control}
          setValue={form.setValue}
          onCategoriesLoaded={setSubjectCategories}
          onCategorySelected={(category) => {
            setShowPointCalc(category.use_points);
            setDefaultMaxPoints(category.max_points);
          }}
        />

        <FormField
          control={form.control}
          name="grade"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("grades.grade")}
                <Asterisk className="ml-1" />
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  step="any"
                  disabled={showPointCalc}
                  placeholder={t("grades.add-placeholder")}
                  {...field}
                  onChange={(e) => {
                    if (e.target.value === "") field.onChange("");
                    else field.onChange(Number(e.target.value));
                  }}
                />
              </FormControl>
              <FormMessage />
              <PointToGradeCalculator
                showPointCalc={showPointCalc}
                setShowPointCalc={setShowPointCalc}
                defaultMaxPoints={defaultMaxPoints}
                field={field}
              />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <div className="flex flex-col gap-2">
              <FormItem>
                <FormLabel>{t("grades.description")}</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder={t("grades.description-prompt")}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
              <span className="text-sm text-right mr-2 text-muted-foreground">
                {field.value?.length ?? 0} / {maxLengthDescription}
              </span>
            </div>
          )}
        />

        <FormField
          control={form.control}
          name="weight"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("grades.weight")}
                <Asterisk className="ml-1" />
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  step="any"
                  placeholder={t("grades.weight-placeholder")}
                  {...field}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="date"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("grades.date")}
                <Asterisk className="ml-1" />
              </FormLabel>
              <br />
              <FormControl>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant={"outline"}
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !date && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                      {date ? (
                        getDateOrDateTimeLong(date)
                      ) : (
                        <span>{t("grades.date-prompt")}</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      {...field}
                      mode="single"
                      selected={date}
                      onSelect={(value) => {
                        setDate(value);
                        field.onChange(value);
                      }}
                    />
                    <div className="p-3 border-t border-border">
                      <TimePicker
                        {...field}
                        setDate={(value) => {
                          setDate(value);
                          field.onChange(value);
                        }}
                        date={date}
                      />
                    </div>
                  </PopoverContent>
                </Popover>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          data-umami-event="Edit Grade"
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
