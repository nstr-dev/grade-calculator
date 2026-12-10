import { LandingPage } from "@/components/pages/landing-page";
import { auth } from "@/lib/auth";
import { getProvidersByEnvironment } from "@/lib/loginProviderRoute";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

const title = "Grade Calculator - Weighted Averages & Required Grades";
const description =
  "Free, open-source grade calculator. Track your grades, calculate weighted averages and see the grade you need to pass, with any numeric grading scale.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Grade Calculator",
    url: "/",
    title,
    description,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Grade Calculator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og-image.png"],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Grade Calculator",
  url: "https://grades.nstr.dev",
  description,
  applicationCategory: "EducationalApplication",
  operatingSystem: "Any",
  isAccessibleForFree: true,
  license: "https://www.apache.org/licenses/LICENSE-2.0",
  author: {
    "@type": "Person",
    name: "Noah Streller",
    url: "https://github.com/noahstreller",
  },
};

export default async function Landing() {
  const session = await auth();
  if (session) redirect("/home");
  if (getProvidersByEnvironment().selfhosted) redirect("/login");
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingPage />
    </>
  );
}
