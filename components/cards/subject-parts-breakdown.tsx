"use client";
import { ColoredGrade } from "@/components/colored-grade";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { round, truncateText } from "@/lib/utils";
import { Average } from "@/types/types";
import { useTranslations } from "next-intl";

export function SubjectPartsBreakdown({ average }: { average: Average }) {
  const t = useTranslations();
  const parts = average.partAverages;
  if (!parts || parts.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("subjects.parts.breakdown-title")}</CardTitle>
        <CardDescription>{t("subjects.parts.breakdown-desc")}</CardDescription>
      </CardHeader>
      <CardContent>
        {parts.map((part) => (
          <div
            key={part.partId}
            className="flex flex-row justify-between items-center w-full py-2 border-b gap-2"
          >
            <div className="flex flex-col">
              <span className="text-sm font-medium">
                {truncateText(part.name, 30).text}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("subjects.parts.weight-info", {
                  weight: round(part.weight, 2),
                  share: round(part.effectiveWeight * 100, 1),
                })}
                {" · "}
                {part.gradeAmount}{" "}
                {t("grades.grades", { count: part.gradeAmount })}
              </span>
            </div>
            {part.average !== null && part.average !== undefined ? (
              <ColoredGrade grade={part.average} />
            ) : (
              <span className="text-sm text-muted-foreground">
                {t("subjects.parts.no-grades")}
              </span>
            )}
          </div>
        ))}
        {!!average.unassignedGradeAmount && (
          <p className="text-xs text-muted-foreground pt-2">
            {t("subjects.parts.unassigned", {
              count: average.unassignedGradeAmount,
            })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
