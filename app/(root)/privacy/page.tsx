import PrivacyPolicy from "@/components/pages/privacy-policy";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPolicyPage() {
  return <PrivacyPolicy />;
}
