"use client";

import { useUser } from "@/app/providers";
import { PageSkeleton } from "@/components/PageSkeleton";
import { useIsRestoring } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

interface OnboardingGuardProps {
  children: React.ReactNode;
}

/** Sends an account with no profile to onboarding. Everyone else sees the app at once. */
export function OnboardingGuard({ children }: OnboardingGuardProps) {
  const { user } = useUser();
  const router = useRouter();
  const pathname = usePathname();
  const isRestoring = useIsRestoring();
  const needsOnboarding =
    user !== null && !user.profileCompleted && pathname !== "/onboarding";

  useEffect(() => {
    if (needsOnboarding) router.replace("/onboarding");
  }, [needsOnboarding, router]);

  // Queries report "not loading, no data" until the saved cache is read, so a page
  // drawn now would flash its empty or error screen.
  if (isRestoring) return <PageSkeleton />;
  if (needsOnboarding) return null;

  return <>{children}</>;
}
