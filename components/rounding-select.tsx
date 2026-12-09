"use client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { ChevronDown, Sigma } from "lucide-react";
import { useTranslations } from "next-intl";

export const ROUNDING_STEPS = [0.1, 0.25, 0.5, 1];

export function RoundingSelect({
  value,
  onChange,
  className,
}: Readonly<{
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  className?: string;
}>) {
  const t = useTranslations();
  const label = value
    ? t("subjects.rounding.step", { step: value })
    : t("subjects.rounding.none");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground",
            value && "text-foreground",
            className
          )}
          aria-label={t("subjects.rounding.label")}
        >
          <Sigma className="size-4" />
          <span className="whitespace-nowrap">{label}</span>
          <ChevronDown className="size-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup
          value={String(value ?? "")}
          onValueChange={(selected) =>
            onChange(selected === "" ? null : Number(selected))
          }
        >
          <DropdownMenuRadioItem value="">
            {t("subjects.rounding.none")}
          </DropdownMenuRadioItem>
          {ROUNDING_STEPS.map((step) => (
            <DropdownMenuRadioItem key={step} value={String(step)}>
              {t("subjects.rounding.step", { step })}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SubjectRoundingField({ control }: Readonly<{ control: any }>) {
  const t = useTranslations();
  return (
    <FormField
      control={control}
      name="rounding"
      render={({ field }) => (
        <FormItem className="flex flex-row items-center gap-2 justify-between rounded-lg border p-4 space-y-0">
          <div className="space-y-0.5">
            <FormLabel className="text-base">
              {t("subjects.rounding.subject-title")}
            </FormLabel>
            <FormDescription>
              {t("subjects.rounding.subject-description")}
            </FormDescription>
          </div>
          <FormControl>
            <RoundingSelect value={field.value} onChange={field.onChange} />
          </FormControl>
        </FormItem>
      )}
    />
  );
}
