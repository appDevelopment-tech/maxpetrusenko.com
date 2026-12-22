import { EntityPageView, entityMetadata } from "@/components/seo/EntityPageView";

export const metadata = entityMetadata("facts");

export default function Page() {
  return <EntityPageView slug="facts" />;
}
