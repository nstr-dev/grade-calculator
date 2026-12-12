"use client";
import { AverageOverview } from "@/components/cards/average-overview";
import { GradeOverview } from "@/components/cards/grade-overview";
import { RequiredGrades } from "@/components/cards/required-grades";
import { cn } from "@/lib/utils";
import { MOCKDATA } from "@/mockdata-export";
import {
  animate,
  motion,
  MotionValue,
  useMotionValue,
  useReducedMotion,
  useInView,
  useSpring,
  useTransform,
} from "framer-motion";
import { CalculatorIcon, GroupIcon, LineChartIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { ReactNode, useCallback, useEffect, useRef, useState } from "react";

type Demo = {
  value: string;
  label: string;
  icon: ReactNode;
};

function DemoCard({ value }: Readonly<{ value: string }>) {
  if (value === "grade-overview")
    return (
      <GradeOverview
        data={MOCKDATA.data}
        failingData={MOCKDATA.failingData(MOCKDATA.averageData)}
        passingData={MOCKDATA.passingData(MOCKDATA.averageData)}
        animate={false}
      />
    );
  if (value === "average-overview")
    return (
      <AverageOverview
        data={MOCKDATA.data}
        averageData={MOCKDATA.averageData}
        animate={false}
      />
    );
  return (
    <RequiredGrades
      averageData={MOCKDATA.averageData}
      showPassingGrades
      alwaysOpen
    />
  );
}

function HandCard({
  value,
  label,
  offset,
  spread,
  reduceMotion,
  maxHeight,
  onSelect,
  onHeight,
}: Readonly<{
  value: string;
  label: string;
  offset: number;
  spread: MotionValue<number>;
  reduceMotion: boolean;
  maxHeight?: number;
  onSelect: () => void;
  onHeight: (value: string, height: number) => void;
}>) {
  const front = offset === 0;
  const pos = useSpring(offset, { stiffness: 170, damping: 24 });
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduceMotion) pos.jump(offset);
    else pos.set(offset);
  }, [offset, reduceMotion, pos]);

  useEffect(() => {
    const el = content.current;
    if (!el) return;
    const observer = new ResizeObserver(() => onHeight(value, el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, [value, onHeight]);

  const away = (p: number) => Math.min(1, Math.abs(p));
  const x = useTransform([pos, spread], ([p, s]: number[]) => `${p * 40 * s}%`);
  const y = useTransform([pos, spread], ([p, s]: number[]) => 16 * (1 - s) * away(p));
  const rotate = useTransform([pos, spread], ([p, s]: number[]) => p * 6 * s);
  const scale = useTransform([pos, spread], ([p, s]: number[]) => {
    const center = 0.96 + 0.04 * s;
    const side = 0.94 - 0.14 * s;
    return center + (side - center) * away(p);
  });
  const opacity = useTransform([pos, spread], ([p, s]: number[]) => {
    const side = Math.min(1, s / 0.4);
    return 1 + (side - 1) * away(p);
  });

  return (
    <motion.div
      style={{ x, y, rotate, scale, opacity }}
      className={cn(
        "self-start will-change-transform [grid-area:1/1]",
        front ? "z-[1]" : "z-0 max-lg:hidden",
      )}
    >
      <div
        style={front ? undefined : { maxHeight }}
        className={cn(
          "relative overflow-hidden rounded-lg transition duration-300 ease-out",
          !front && "opacity-70 hover:-translate-y-4 hover:opacity-100",
        )}
      >
        <div
          ref={content}
          inert={!front}
          className={cn(!front && "pointer-events-none")}
        >
          <DemoCard value={value} />
        </div>
        {!front && (
          <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={onSelect}
            data-umami-event="Landing Demo"
            data-umami-event-demo={value}
            title={label}
            className="absolute inset-0 cursor-pointer"
          />
        )}
      </div>
    </motion.div>
  );
}

export function LandingDemo() {
  const t = useTranslations();
  const [selected, setSelected] = useState("grade-overview");
  const [heights, setHeights] = useState<Record<string, number>>({});
  const stage = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion() ?? false;
  const inView = useInView(stage, { once: true, amount: 0.35 });
  const spread = useMotionValue(0);

  useEffect(() => {
    if (!inView) return;
    if (reduceMotion) {
      spread.jump(1);
      return;
    }
    const controls = animate(spread, 1, {
      duration: 1.1,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [inView, reduceMotion, spread]);

  const onHeight = useCallback(
    (value: string, height: number) =>
      setHeights((h) => (h[value] === height ? h : { ...h, [value]: height })),
    [],
  );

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
  const selectedIndex = demos.findIndex((demo) => demo.value === selected);
  const height = heights[selected];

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
      <div
        ref={stage}
        style={{ height }}
        className="grid select-none motion-safe:transition-[height] motion-safe:duration-500 motion-safe:ease-out"
      >
        {demos.map((demo, i) => (
          <HandCard
            key={demo.value}
            value={demo.value}
            label={demo.label}
            offset={((i - selectedIndex + 4) % 3) - 1}
            spread={spread}
            reduceMotion={reduceMotion}
            maxHeight={height}
            onSelect={() => setSelected(demo.value)}
            onHeight={onHeight}
          />
        ))}
      </div>
    </div>
  );
}
