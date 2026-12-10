import { LandingCalculator } from "@/components/landing/calculator";
import { LandingDemo } from "@/components/landing/demo";
import {
  ReadoutLabel,
  ReadoutPanel,
  SegmentDigits,
} from "@/components/landing/readout";
import { Reveal } from "@/components/landing/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SiGithub } from "@icons-pack/react-simple-icons";
import { ArrowRight, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { ReactNode } from "react";

const GITHUB_URL = "https://github.com/noahstreller/grade-calculator";
const LEGACY_URL = "https://legacy.grades.nstr.dev";
const SELFHOSTING_URL =
  "https://links.nstr.dev/projects-grades?page=selfhosting";

const STEPS = ["enter", "see", "track"] as const;

const SPECS: { key: string; href?: string; event?: string }[] = [
  { key: "required" },
  { key: "averages" },
  { key: "scale" },
  { key: "subjects" },
  { key: "overviews" },
  { key: "organization" },
  { key: "data" },
  {
    key: "hosting",
    href: SELFHOSTING_URL,
    event: "Navigate to Selfhosting Guide",
  },
  { key: "license", href: GITHUB_URL, event: "Navigate to GitHub" },
  {
    key: "no-account",
    href: LEGACY_URL,
    event: "Navigate to Legacy Version",
  },
  { key: "price" },
];

const linkClass = "underline underline-offset-4 hover:text-foreground";

export function LandingPage() {
  const t = useTranslations("landing-page");

  return (
    <div className="w-full flex flex-col items-center">
      <section className="relative w-full">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 [background-image:linear-gradient(to_right,hsl(var(--border))_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border))_1px,transparent_1px)] [background-size:2rem_2rem] [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_70%)]"
        />
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pt-8 pb-20 lg:grid-cols-[1fr_1.1fr] lg:pt-16">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <Badge
              variant="outline"
              className="mb-6 gap-2 px-3 py-1 text-sm font-normal bg-background"
            >
              <Sparkles className="size-3.5" />
              {t("hero.badge")}
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl xl:text-6xl text-balance">
              {t("hero.title")}
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground text-balance">
              {t("hero.subtitle")}
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Button size="lg" className="shadow-md" asChild>
                <Link href="/login" data-umami-event="Navigate to App">
                  {t("hero.cta")}
                  <ArrowRight className="size-4 ml-2" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="secondary"
                className="shadow-md"
                asChild
              >
                <Link href={GITHUB_URL} data-umami-event="Navigate to GitHub">
                  <SiGithub className="size-4 mr-2" />
                  {t("hero.github")}
                </Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {t.rich("hero.legacy", {
                link: (text) => (
                  <Link
                    href={LEGACY_URL}
                    data-umami-event="Navigate to Legacy Version"
                    className={linkClass}
                  >
                    {text}
                  </Link>
                ),
              })}
            </p>
          </div>
          <Reveal className="w-full max-w-xl justify-self-center">
            <LandingCalculator />
          </Reveal>
        </div>
      </section>

      <Section title={t("steps.title")} description={t("steps.description")}>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step}>
              <Reveal delay={index * 0.1} className="h-full">
                <div className="flex h-full flex-col gap-4 rounded-xl border bg-card p-5 shadow-sm">
                  <ReadoutPanel className="flex items-center justify-between px-4 py-3">
                    <ReadoutLabel>{t("steps.step")}</ReadoutLabel>
                    <span className="text-2xl">
                      <SegmentDigits
                        value={String(index + 1).padStart(2, "0")}
                        width={2}
                        decimals={0}
                      />
                    </span>
                  </ReadoutPanel>
                  <h3 className="text-lg font-semibold">
                    {t(`steps.items.${step}.title`)}
                  </h3>
                  <p className="text-muted-foreground">
                    {t(`steps.items.${step}.description`)}
                  </p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </Section>

      <Section title={t("specs.title")} description={t("specs.description")}>
        <Reveal>
          <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b bg-muted/40 px-5 py-3">
              <ReadoutLabel>{t("specs.model")}</ReadoutLabel>
              <ReadoutLabel>nstr.dev</ReadoutLabel>
            </div>
            <dl className="divide-y">
              {SPECS.map((spec) => (
                <div
                  key={spec.key}
                  className="grid gap-1 px-5 py-4 sm:grid-cols-[14rem_1fr] sm:gap-6"
                >
                  <dt className="text-sm font-medium uppercase tracking-[0.15em] text-muted-foreground">
                    {t(`specs.rows.${spec.key}.label`)}
                  </dt>
                  <dd>
                    {spec.href
                      ? t.rich(`specs.rows.${spec.key}.value`, {
                          link: (text) => (
                            <Link
                              href={spec.href!}
                              data-umami-event={spec.event}
                              className={linkClass}
                            >
                              {text}
                            </Link>
                          ),
                        })
                      : t(`specs.rows.${spec.key}.value`)}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
      </Section>

      <Section title={t("demo.title")} description={t("demo.description")}>
        <Reveal className="mx-auto w-full max-w-2xl">
          <LandingDemo />
        </Reveal>
      </Section>

      <section className="w-full max-w-6xl px-6 py-16">
        <Reveal>
          <div className="flex flex-col items-center gap-6 rounded-2xl border bg-card px-6 py-12 text-center shadow-lg">
            <h2 className="text-3xl font-bold tracking-tight text-balance">
              {t("cta.title")}
            </h2>
            <p className="max-w-xl text-muted-foreground">
              {t("cta.description")}
            </p>
            <Button size="lg" className="shadow-md" asChild>
              <Link href="/login" data-umami-event="Navigate to App">
                {t("cta.button")}
                <ArrowRight className="size-4 ml-2" />
              </Link>
            </Button>
          </div>
        </Reveal>
        <p className="mt-8 text-center text-sm text-muted-foreground">
          {t.rich("credits", {
            shadcn: (text) => (
              <Link href="https://ui.shadcn.com" className={linkClass}>
                {text}
              </Link>
            ),
            aceternity: (text) => (
              <Link
                href="https://ui.aceternity.com/components"
                className={linkClass}
              >
                {text}
              </Link>
            ),
          })}
        </p>
      </section>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: Readonly<{
  title: string;
  description: string;
  children: ReactNode;
}>) {
  return (
    <section className="w-full max-w-6xl px-6 py-16">
      <div className="mb-10 flex flex-col items-center text-center gap-3">
        <h2 className="text-3xl font-bold tracking-tight text-balance">
          {title}
        </h2>
        <p className="max-w-2xl text-muted-foreground text-balance">
          {description}
        </p>
      </div>
      {children}
    </section>
  );
}
