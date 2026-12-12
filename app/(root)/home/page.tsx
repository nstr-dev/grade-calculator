import GradeAverageCalculator from "@/components/pages/grade-average-calculator";
import { auth } from "@/lib/auth";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Home",
  robots: { index: false, follow: false },
};

export default async function HomePage() {
  const session = await auth();
  if (!session) redirect("/login?callbackUrl=/home");
  return <GradeAverageCalculator />;
}
