"use client";
import { useGradebook } from "@/components/gradebook-provider";
import { usePreferences } from "@/components/preferences-provider";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  clearLandingDraft,
  DEFAULT_LANDING_SCALE,
  LandingDraft,
  readLandingDraft,
} from "@/lib/landing-calculator";
import { catchProblem } from "@/lib/problem";
import { addGrade } from "@/lib/services/grade-service";
import { getSubjectIdElseAdd } from "@/lib/services/subject-service";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export function LandingImportDialog({
  onImported,
}: Readonly<{ onImported: () => void }>) {
  const t = useTranslations("landing-import");
  const tCalculator = useTranslations("landing-page.calculator");
  const preferences = usePreferences();
  const gradebookState = useGradebook();
  const [dismissed, setDismissed] = useState(false);
  const [importing, setImporting] = useState(false);

  // Wait for onboarding to finish, new accounts pick their scale there first.
  const ready =
    !preferences.loading &&
    !preferences.isDefault &&
    !gradebookState.loading &&
    gradebookState.gradebook !== undefined;

  // Never true during server rendering, since preferences start out loading.
  const draft: LandingDraft | null =
    ready && !dismissed ? readLandingDraft() : null;
  const hasGrades = (draft?.grades.length ?? 0) > 0;

  // A draft with only a grading scale was applied during onboarding already.
  useEffect(() => {
    if (draft && !hasGrades) clearLandingDraft();
  }, [draft, hasGrades]);

  if (!draft || !hasGrades || !preferences.preferences || !gradebookState.gradebook)
    return null;

  const { minimumGrade, maximumGrade } = preferences.preferences;
  const fits = draft.grades.every(
    (g) => g.value >= minimumGrade! && g.value <= maximumGrade!
  );
  const subject = draft.subject || tCalculator("default-subject");
  const gradebook = gradebookState.gradebook;

  const close = () => {
    clearLandingDraft();
    setDismissed(true);
  };

  const importDraft = async () => {
    setImporting(true);
    try {
      const subjectId = catchProblem(
        await getSubjectIdElseAdd({
          name: subject,
          weight: 1,
          gradebook_fk: gradebook.id,
        }),
        true
      );
      const results = await Promise.all(
        draft.grades.map((grade) =>
          addGrade({
            value: grade.value,
            weight: grade.weight,
            subject_fk: subjectId,
            gradebook_fk: gradebook.id,
            date: new Date(),
          })
        )
      );
      for (const result of results) catchProblem(result, true);
      toast(t("success"), { description: subject });
      onImported();
    } catch {
      toast(t("error"));
    } finally {
      setImporting(false);
      close();
    }
  };

  return (
    <AlertDialog open onOpenChange={(open) => !open && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {fits ? t("title") : t("mismatch-title")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {fits
              ? t("description", {
                  count: draft.grades.length,
                  subject,
                  gradebook: gradebook.name ?? "",
                })
              : t("mismatch-description", {
                  min: (draft.scale ?? DEFAULT_LANDING_SCALE).min,
                  max: (draft.scale ?? DEFAULT_LANDING_SCALE).max,
                  userMin: minimumGrade!,
                  userMax: maximumGrade!,
                })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {fits ? (
            <>
              <AlertDialogCancel disabled={importing}>
                {t("discard")}
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={importing}
                data-umami-event="Landing Import"
                onClick={(e) => {
                  e.preventDefault();
                  void importDraft();
                }}
              >
                {t("import")}
              </AlertDialogAction>
            </>
          ) : (
            <AlertDialogAction>{t("ok")}</AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
