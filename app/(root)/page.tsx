import { LandingPage } from "@/components/pages/landing-page";
import { auth } from "@/lib/auth";
import { getProvidersByEnvironment } from "@/lib/loginProviderRoute";
import { redirect } from "next/navigation";

export default async function Landing() {
  const session = await auth();
  if (session) redirect("/home");
  if (getProvidersByEnvironment().selfhosted) redirect("/login");
  return <LandingPage />;
}
