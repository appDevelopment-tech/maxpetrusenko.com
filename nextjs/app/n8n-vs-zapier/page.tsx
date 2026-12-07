import { ComparisonPageView, comparisonMetadata } from "@/components/seo/ComparisonPageView";

export const metadata = comparisonMetadata("n8n-vs-zapier");

export default function Page() {
  return <ComparisonPageView slug="n8n-vs-zapier" />;
}
