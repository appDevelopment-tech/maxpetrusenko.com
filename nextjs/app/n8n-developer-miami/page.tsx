import { LocalPageView, localMetadata } from "@/components/seo/LocalPageView";

export const metadata = localMetadata("n8n-developer-miami");

export default function Page() {
  return <LocalPageView slug="n8n-developer-miami" />;
}
