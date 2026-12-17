import { redirect } from "next/navigation";

// The technical dashboard moved to the public, plain-language insights page.
export default function LegacyAnalyticsPage() {
  redirect("/insights");
}
