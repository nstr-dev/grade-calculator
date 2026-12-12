import CookiePolicy from "@/components/pages/cookie-policy";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Cookie Policy" };

export default function CookiePolicyPage() {
  return <CookiePolicy />;
}
