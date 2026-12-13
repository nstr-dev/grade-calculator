"use client";
import { useGradebook } from "@/components/gradebook-provider";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Drawer, DrawerContent, DrawerTrigger } from "@/components/ui/drawer";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { LoadingSpinner } from "@/components/ui/spinner";
import { Gradebook } from "@/db/schema";
import { cn, truncateText } from "@/lib/utils";
import { Check, ChevronsUpDown } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { isMobile } from "react-device-detect";

export function GradebookComboBox({ className }: { className?: string }) {
  const gradebookState = useGradebook();
  const [open, setOpen] = useState(false);
  const session = useSession();
  const isDesktop = !isMobile;

  if (session.status !== "authenticated") return null;

  if (isDesktop) {
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn("w-[150px] justify-between", className)}
          >
            {gradebookState.loading ? (
              <LoadingSpinner />
            ) : (
              truncateText(gradebookState.gradebook?.name ?? "", 20).text
            )}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[200px] p-0" align="start">
          <GradebookList
            selected={gradebookState.gradebook}
            gradebooks={gradebookState.gradebooks}
            setOpen={setOpen}
            setSelectedGradebook={gradebookState.setGradebook}
          />
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Drawer repositionInputs={false} open={open} onOpenChange={setOpen}>
      <DrawerTrigger
        asChild
        className={cn("w-[150px] justify-between", className)}
      >
        <Button variant="outline">
          {gradebookState.loading ? (
            <LoadingSpinner />
          ) : (
            truncateText(gradebookState.gradebook?.name ?? "", 15).text
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <div className="mt-4 border-t">
          <GradebookList
            selected={gradebookState.gradebook}
            gradebooks={gradebookState.gradebooks}
            setOpen={setOpen}
            setSelectedGradebook={gradebookState.setGradebook}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function GradebookList({
  gradebooks,
  selected,
  setOpen,
  setSelectedGradebook: setSelectedGradebook,
}: {
  gradebooks: Gradebook[];
  selected: Gradebook | undefined;
  setOpen: (open: boolean) => void;
  setSelectedGradebook: (gradebook: Gradebook) => void;
}) {
  const t = useTranslations();
  const sortedGradebooks = () => {
    return gradebooks.sort((a, b) => {
      return a.name!.localeCompare(b.name!);
    });
  };
  return (
    <Command>
      <CommandInput placeholder={t("filters.filter-by-gradebook")} />
      <CommandList>
        <CommandEmpty>{t("errors.no-results")}</CommandEmpty>
        <CommandGroup>
          {sortedGradebooks().map((gradebook) => (
            <CommandItem
              key={gradebook.name}
              value={gradebook.name ?? ""}
              onSelect={() => {
                setSelectedGradebook(gradebook);
                setOpen(false);
              }}
            >
              <Check
                className={cn(
                  "mr-2 h-4 w-4",
                  gradebook.id === selected?.id ? "opacity-100" : "opacity-0"
                )}
              />

              {truncateText(gradebook.name ?? "", 15).text}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
