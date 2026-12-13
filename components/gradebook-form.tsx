"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { DefaultValues, useForm } from "react-hook-form";
import { z } from "zod";

import { useGradebook } from "@/components/gradebook-provider";
import { usePreferences } from "@/components/preferences-provider";
import { Button } from "@/components/ui/button";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSpinner } from "@/components/ui/spinner";
import { Gradebook } from "@/db/schema";
import { catchProblem } from "@/lib/problem";
import {
  deleteGradebook,
  insertGradebook,
  updateGradebook,
} from "@/lib/services/gradebook-service";
import { addGradebookToast } from "@/lib/toasts";
import { cn, truncateText } from "@/lib/utils";
import { Check, ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Asterisk } from "./ui/asterisk";
import { Input } from "./ui/input";

export function CreateGradebookForm({ setOpen }: { setOpen: Function }) {
  const t = useTranslations();
  const gradebookState = useGradebook();
  const preferences = usePreferences().preferences!;
  const [submitting, setSubmitting] = useState(false);

  type FormValues = {
    gradebook: string;
  };

  const FormSchema = z.object({
    gradebook: z
      .string({
      error: (issue) =>
        issue.input === undefined ? t("errors.required") : undefined,
    })
      .trim()
      .min(1, { message: t("errors.required") })
      .max(255),
  });

  const defaultValues: DefaultValues<FormValues> = {
    gradebook: "",
  };

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
  });

  async function onSubmit(data: z.infer<typeof FormSchema>) {
    setSubmitting(true);
    const gradebook = data.gradebook;
    try {
      let inserted: Gradebook = catchProblem(
        await insertGradebook(gradebook, false),
        true
      );

      form.reset(defaultValues);
      form.setFocus("gradebook");
      if (inserted) {
        gradebookState.setGradebooks([...gradebookState.gradebooks, inserted]);
        addGradebookToast(gradebook);
        setSubmitting(false);
      }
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
          name="gradebook"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("gradebooks.name-label")} <Asterisk className="ml-1" />
              </FormLabel>
              <FormControl>
                <Input
                  placeholder={t("gradebooks.enter-name-prompt")}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          data-umami-event="Create Gradebook"
          data-umami-event-gradebook={form.getValues("gradebook")}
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

export function EditGradebookForm({ setOpen }: { setOpen: Function }) {
  const t = useTranslations();
  const gradebookState = useGradebook();
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [selected, setSelected] = useState<Gradebook | undefined>(
    gradebookState.gradebook
  );

  async function handleDelete() {
    setSubmitting(true);
    if (!selected) return;
    let deleted: Gradebook = catchProblem(await deleteGradebook(selected?.id));
    if (deleted) {
      gradebookState.setGradebooks([
        ...gradebookState.gradebooks.filter(
          (gradebook) => gradebook.id !== selected?.id
        ),
      ]);
      setSubmitting(false);
    }
    setOpen(false);
  }

  type FormValues = {
    gradebookName: string;
    gradebook: number;
  };

  const FormSchema = z.object({
    gradebook: z.number({
      error: (issue) =>
        issue.input === undefined ? t("errors.required") : undefined,
    }),
    gradebookName: z
      .string({
      error: (issue) =>
        issue.input === undefined ? t("errors.required") : undefined,
    })
      .trim()
      .min(1, { message: t("errors.required") })
      .max(255),
  });

  const defaultValues: DefaultValues<FormValues> = {
    gradebook: selected?.id!,
    gradebookName: selected?.name ?? "",
  };

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
  });

  useEffect(() => {
    form.reset(defaultValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gradebookState.gradebook, selected]);

  async function onSubmit(data: z.infer<typeof FormSchema>) {
    if (data.gradebookName === selected?.name) {
      setOpen(false);
      return;
    }
    setSubmitting(true);
    const newGradebook: Gradebook = {
      ...selected!,
      name: data.gradebookName,
    };
    let inserted: Gradebook = catchProblem(await updateGradebook(newGradebook));
    if (inserted) {
      gradebookState.setGradebooks([
        ...gradebookState.gradebooks.filter(
          (gradebook) => gradebook.id !== selected?.id
        ),
        inserted,
      ]);
      setSubmitting(false);
    }
    setOpen(false);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 m-5">
        <FormField
          control={form.control}
          name="gradebook"
          render={({ field }) => (
            <FormItem className="flex flex-col">
              <FormLabel>
                {t("gradebooks.to-change-label")} <Asterisk className="ml-1" />
              </FormLabel>
              <Popover open={selectorOpen} onOpenChange={setSelectorOpen}>
                <PopoverTrigger asChild>
                  <FormControl>
                    <Button
                      variant="outline"
                      role="combobox"
                      className={cn(
                        "w-full justify-between",
                        !field.value && "text-muted-foreground"
                      )}
                    >
                      {loading && (
                        <div className="flex flex-row gap-2 items-center">
                          <LoadingSpinner />
                          {t("generic.loading")}
                        </div>
                      )}
                      {field.value
                        ? truncateText(
                            gradebookState.gradebooks.find(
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
                        {gradebookState.gradebooks.length === 0 ? (
                          <CommandItem disabled>
                            {t("errors.no-gradebooks")}
                          </CommandItem>
                        ) : (
                          gradebookState.gradebooks.map((gradebook) => (
                            <CommandItem
                              value={gradebook.name!}
                              key={gradebook.id}
                              onSelect={() => {
                                setSelected(gradebook);
                                form.setValue("gradebook", gradebook.id!);
                                setSelectorOpen(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  gradebook.id === field.value
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {truncateText(gradebook.name!, 35).text}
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
        <FormField
          control={form.control}
          name="gradebookName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t("gradebooks.name-label")} <Asterisk className="ml-1" />
              </FormLabel>
              <FormControl>
                <Input
                  placeholder={t("gradebooks.enter-name-prompt")}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-3">
          <Button
            data-umami-event="Edit Gradebook"
            data-umami-event-gradebook={form.getValues("gradebookName")}
            className="w-full"
            type="submit"
            disabled={submitting}
          >
            {submitting ? <LoadingSpinner /> : t("actions.submit")}
          </Button>

          <Button
            className="w-full"
            variant="destructive"
            disabled={
              gradebookState.gradebooks.length <= 1 ||
              submitting ||
              gradebookState.gradebook?.id === selected?.id
            }
            onClick={handleDelete}
          >
            {submitting ? <LoadingSpinner /> : t("gradebooks.delete")}
          </Button>
        </div>
      </form>
    </Form>
  );
}
