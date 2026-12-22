import { EntityPageView, entityMetadata } from "@/components/seo/EntityPageView";

export const metadata = entityMetadata("founder");

export default function Page() {
  return <EntityPageView slug="founder" />;
}
