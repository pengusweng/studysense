import { LandingContainer } from "@/features/landing/containers/LandingContainer";
import { ButtonLink } from "@/components/atoms/ButtonLink";
import { NoticePage } from "@/components/organisms/NoticePage";
import { SYNTHETIC_DEMO, SYNTHETIC_SOURCE } from "@/lib/demoMode";

export default function Home() {
  if (SYNTHETIC_DEMO) {
    return (
      <NoticePage title="StudySense synthetic demonstration" line={SYNTHETIC_SOURCE}>
        <ButtonLink href="/setup">Open the demo</ButtonLink>
      </NoticePage>
    );
  }
  return <LandingContainer />;
}
