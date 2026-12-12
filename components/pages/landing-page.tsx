import { LandingCalculator } from "@/components/landing/calculator";
import { LandingDemo } from "@/components/landing/demo";
import { HeroReveal } from "@/components/landing/hero-reveal";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SiGithub } from "@icons-pack/react-simple-icons";
import {
  ArchiveIcon,
  ArrowRight,
  CalculatorIcon,
  CloudIcon,
  DatabaseIcon,
  GroupIcon,
  LayersIcon,
  LineChartIcon,
  LucideIcon,
  PencilLineIcon,
  RulerIcon,
  ServerIcon,
  TargetIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { ReactNode } from "react";

const GITHUB_URL = "https://github.com/noahstreller/grade-calculator";
const LEGACY_URL = "https://legacy.grades.nstr.dev";
const SELFHOSTING_URL =
  "https://links.nstr.dev/projects-grades?page=selfhosting";

const STEPS: { key: string; icon: LucideIcon }[] = [
  { key: "enter", icon: PencilLineIcon },
  { key: "see", icon: TargetIcon },
  { key: "track", icon: CloudIcon },
];

const FEATURES: {
  key: string;
  icon: LucideIcon;
  href?: string;
  event?: string;
}[] = [
  { key: "required", icon: CalculatorIcon },
  { key: "averages", icon: GroupIcon },
  { key: "scale", icon: RulerIcon },
  { key: "subjects", icon: LayersIcon },
  { key: "overviews", icon: LineChartIcon },
  { key: "organization", icon: ArchiveIcon },
  { key: "data", icon: DatabaseIcon },
  {
    key: "hosting",
    icon: ServerIcon,
    href: SELFHOSTING_URL,
    event: "Navigate to Selfhosting Guide",
  },
  { key: "license", icon: SiGithub, href: GITHUB_URL, event: "Navigate to GitHub" },
];

const linkClass = "underline underline-offset-4 hover:text-foreground";

export function LandingPage() {
  const t = useTranslations("landing-page");

  return (
    <div className="w-full flex flex-col items-center overflow-x-clip">
      <section className="mx-auto grid w-full max-w-6xl items-start gap-x-12 gap-y-8 px-6 pt-8 pb-16 lg:grid-cols-[1fr_1.1fr] lg:grid-rows-[auto_1fr] lg:pt-16">
        <div className="hero-cover relative z-[1] flex flex-col items-center bg-background text-center lg:items-start lg:text-left lg:pt-5">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl text-balance">
            {t("hero.title")}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted-foreground text-balance">
            {t("hero.subtitle")}
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <Button size="lg" asChild>
              <Link href="/login" data-umami-event="Navigate to App">
                {t("hero.cta")}
                <ArrowRight className="size-4 ml-2" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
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
        <HeroReveal className="w-full max-w-xl justify-self-center lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <LandingCalculator />
        </HeroReveal>
        <Card className="relative z-[1] w-full max-w-xl justify-self-center lg:max-w-none">
          <CardHeader>
            <CardTitle className="text-xl">{t("steps.title")}</CardTitle>
            <CardDescription>{t("steps.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-4">
              {STEPS.map(({ key, icon: Icon }) => (
                <li key={key} className="flex gap-3">
                  <Icon className="size-5 mt-0.5 shrink-0 text-muted-foreground" />
                  <div className="flex flex-col gap-1">
                    <h3 className="font-semibold leading-tight">
                      {t(`steps.items.${key}.title`)}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {t(`steps.items.${key}.description`)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </section>

      <Section title={t("demo.title")} description={t("demo.description")}>
        <div className="mx-auto w-full max-w-2xl">
          <LandingDemo />
        </div>
      </Section>

      <Section title={t("specs.title")} description={t("specs.description")}>
        <Card>
          <CardContent className="grid gap-x-8 gap-y-6 p-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ key, icon: Icon, href, event }) => (
              <div key={key} className="flex gap-3">
                <Icon className="size-4 mt-1 shrink-0 text-muted-foreground" />
                <div className="flex flex-col gap-1">
                  <h3 className="font-semibold">
                    {t(`specs.rows.${key}.label`)}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {href
                      ? t.rich(`specs.rows.${key}.value`, {
                          link: (text) => (
                            <Link
                              href={href}
                              data-umami-event={event}
                              className={linkClass}
                            >
                              {text}
                            </Link>
                          ),
                        })
                      : t(`specs.rows.${key}.value`)}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </Section>

      <section className="w-full max-w-6xl px-6 py-16">
        <Card>
          <CardHeader className="items-center text-center">
            <CardTitle className="text-3xl font-bold text-balance">
              {t("cta.title")}
            </CardTitle>
            <CardDescription className="text-base">
              {t("cta.description")}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button size="lg" asChild>
              <Link href="/login" data-umami-event="Navigate to App">
                {t("cta.button")}
                <ArrowRight className="size-4 ml-2" />
              </Link>
            </Button>
          </CardContent>
        </Card>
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
      <div className="mb-8 flex flex-col items-center gap-2 text-center">
        <h2 className="text-3xl font-bold tracking-tight text-balance">
          {title}
        </h2>
        <p className="text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}
