import { EntityPageView, entityMetadata } from "@/components/seo/EntityPageView";

export const metadata = entityMetadata("help");

export default function Page() {
  return <EntityPageView slug="help" />;
}
