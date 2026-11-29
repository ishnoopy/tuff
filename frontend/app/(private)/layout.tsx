import BottomNav from "@/components/BottomNav";
import { OnboardingGuard } from "@/components/OnboardingGuard";
import { PendingNudgeMascotWrapper } from "@/components/PendingNudgeMascotWrapper";
import { TimerPill } from "@/components/TimerPill";
import { TimerProvider } from "@/contexts/TimerContext";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import "../globals.css";

export const metadata: Metadata = {
  title: "TUFF",
  description: "Gym performance tracking and analysis",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  // The access cookie lasts 15 minutes and the refresh cookie 30 days. With only the
  // refresh cookie left the session is still good: the first API call renews it.
  if (!cookieStore.has("access_token") && !cookieStore.has("refresh_token")) {
    redirect("/login");
  }

  return (
    <TimerProvider>
      <div
        className="antialiased font-sans text-foreground flex min-h-screen flex-col relative"
      >
        <OnboardingGuard>
          <TimerPill />
          <PendingNudgeMascotWrapper />
          <div className="flex-1 relative z-10">{children}</div>
          <BottomNav className="" />
        </OnboardingGuard>
      </div>
    </TimerProvider>
  );
}
