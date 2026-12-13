"use client";
import { useGradebook } from "@/components/gradebook-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { prepareDataForExport } from "@/lib/services/export-service";
import {
  exportToClipboard,
  exportToJSONFile,
  importFromJSON,
  importFromText,
} from "@/lib/services/notAsyncLogic";
import {
  ClipboardCopy,
  ClipboardPaste,
  Database,
  FileInput,
  FileOutput,
  FolderInput,
  FolderOutput,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function ImportExportButton({
  expanded = false,
}: {
  expanded?: boolean;
}) {
  const session = useSession();
  const gradebookState = useGradebook();
  const [purge, setPurge] = useState(true);

  return session.status === "authenticated" ? (
    expanded ? (
      <ExpandedImportExportButton
        gradebookState={gradebookState}
        purge={purge}
        setPurge={setPurge}
      />
    ) : (
      <CompactImportExportButton
        gradebookState={gradebookState}
        purge={purge}
        setPurge={setPurge}
      />
    )
  ) : null;
}

function CompactImportExportButton({
  gradebookState,
  purge,
  setPurge,
}: {
  gradebookState: ReturnType<typeof useGradebook>;
  purge: boolean;
  setPurge: (value: boolean) => void;
}) {
  const t = useTranslations();
  return (
    <div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" className="flex-shrink-0">
            <Database className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all text-inherit" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>{t("data-management.title")}</DropdownMenuLabel>
          <DropdownMenuCheckboxItem checked={purge} onCheckedChange={setPurge}>
            {t("data-management.replace")}
          </DropdownMenuCheckboxItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FolderInput className="size-4 mr-2" />
              {t("data-management.import.title")}
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent>
                <DropdownMenuItem
                  onClick={() =>
                    importFromText(purge, gradebookState.gradebook?.id)
                  }
                >
                  <ClipboardPaste className="size-4 mr-2" />
                  {t("data-management.import.clipboard")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() =>
                    importFromJSON(purge, gradebookState.gradebook?.id!)
                  }
                >
                  <FileOutput className="size-4 mr-2" />
                  {t("data-management.import.json")}
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FolderOutput className="size-4 mr-2" />
              {t("data-management.export.title")}
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent>
                <DropdownMenuItem
                  onClick={async () =>
                    exportToClipboard(
                      await prepareDataForExport(
                        gradebookState.gradebook?.name ?? "",
                        gradebookState.gradebook?.id
                      )
                    )
                  }
                >
                  <ClipboardCopy className="size-4 mr-2" />
                  {t("data-management.export.clipboard")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={async () =>
                    exportToJSONFile(
                      await prepareDataForExport(
                        gradebookState.gradebook?.name ?? "",
                        gradebookState.gradebook?.id
                      ),
                      gradebookState.gradebook?.name
                    )
                  }
                >
                  <FileInput className="size-4 mr-2" />
                  {t("data-management.export.json")}
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
function ExpandedImportExportButton({
  gradebookState,
  purge,
  setPurge,
}: {
  gradebookState: ReturnType<typeof useGradebook>;
  purge: boolean;
  setPurge: (value: boolean) => void;
}) {
  const t = useTranslations();
  return (
    <div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className="flex-1 flex-shrink-0 w-full flex flex-row gap-2"
          >
            <Database className="size-4 text-inherit" />
            {t("data-management.title")}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>{t("data-management.title")}</DropdownMenuLabel>
          <DropdownMenuCheckboxItem checked={purge} onCheckedChange={setPurge}>
            {t("data-management.replace")}
          </DropdownMenuCheckboxItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FolderInput className="size-4 mr-2" />
              {t("data-management.import.title")}
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent>
                <DropdownMenuItem
                  onClick={() =>
                    importFromText(purge, gradebookState.gradebook?.id)
                  }
                >
                  <ClipboardPaste className="size-4 mr-2" />
                  {t("data-management.import.clipboard")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() =>
                    importFromJSON(purge, gradebookState.gradebook?.id!)
                  }
                >
                  <FileOutput className="size-4 mr-2" />
                  {t("data-management.import.json")}
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FolderOutput className="size-4 mr-2" />
              {t("data-management.export.title")}
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
              <DropdownMenuSubContent>
                <DropdownMenuItem
                  onClick={async () =>
                    exportToClipboard(
                      await prepareDataForExport(
                        gradebookState.gradebook?.name ?? "",
                        gradebookState.gradebook?.id
                      )
                    )
                  }
                >
                  <ClipboardCopy className="size-4 mr-2" />
                  {t("data-management.export.clipboard")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={async () =>
                    exportToJSONFile(
                      await prepareDataForExport(
                        gradebookState.gradebook?.name ?? "",
                        gradebookState.gradebook?.id
                      ),
                      gradebookState.gradebook?.name
                    )
                  }
                >
                  <FileInput className="size-4 mr-2" />
                  {t("data-management.export.json")}
                </DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuPortal>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
