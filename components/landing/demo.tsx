"use client";
import { AverageOverview } from "@/components/cards/average-overview";
import { GradeOverview } from "@/components/cards/grade-overview";
import { RequiredGrades } from "@/components/cards/required-grades";
import { MOCKDATA } from "@/mockdata-export";
import { motion } from "framer-motion";
import { CalculatorIcon, GroupIcon, LineChartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ReactNode, useState } from "react";

type Demo = {
  value: string;
  label: string;
  icon: ReactNode;
};

export function LandingDemo() {
  const t = useTranslations();
  const [selected, setSelected] = useState("grade-overview");

  const demos: Demo[] = [
    {
      value: "grade-overview",
      label: t("landing-page.demo.grades"),
      icon: <LineChartIcon className="size-4 text-muted-foreground" />,
    },
    {
      value: "average-overview",
      label: t("landing-page.demo.averages"),
      icon: <GroupIcon className="size-4 text-muted-foreground" />,
    },
    {
      value: "required-grades",
      label: t("landing-page.demo.calculator"),
      icon: <CalculatorIcon className="size-4 text-muted-foreground" />,
    },
  ];

  return (
    <div className="flex flex-col gap-6 w-full">
      <div className="flex justify-center">
        <div className="relative flex max-w-full overflow-x-auto no-visible-scrollbar border-muted border-2 rounded-full p-1.5 shadow-md">
          {demos.map((demo) => (
            <button
              key={demo.value}
              onClick={() => setSelected(demo.value)}
              data-umami-event="Landing Demo"
              data-umami-event-demo={demo.value}
              className="relative px-3 sm:px-4 py-1.5 rounded-full whitespace-nowrap text-sm sm:text-base"
            >
              {selected === demo.value && (
                <motion.div
                  layoutId="landing-demo-pill"
                  transition={{ type: "spring", bounce: 0.3, duration: 0.6 }}
                  className="absolute inset-0 bg-muted shadow-lg rounded-full"
                />
              )}
              <span className="relative flex flex-row gap-2 items-center text-foreground">
                {demo.icon}
                {demo.label}
              </span>
            </button>
          ))}
        </div>
      </div>
      <motion.div layout className="select-none">
        {selected === "grade-overview" && (
          <GradeOverview
            data={MOCKDATA.data}
            failingData={MOCKDATA.failingData(MOCKDATA.averageData)}
            passingData={MOCKDATA.passingData(MOCKDATA.averageData)}
            animate={false}
          />
        )}
        {selected === "average-overview" && (
          <AverageOverview
            data={MOCKDATA.data}
            averageData={MOCKDATA.averageData}
            animate={false}
          />
        )}
        {selected === "required-grades" && (
          <RequiredGrades
            averageData={MOCKDATA.averageData}
            showPassingGrades
          />
        )}
      </motion.div>
    </div>
  );
}
