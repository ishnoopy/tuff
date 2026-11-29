// app/(public)/layout.tsx
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "TUFF - Sign In",
  description: "Sign in to your TUFF account",
};

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Check if user is already authenticated
  const cookieStore = await cookies();

  // A refresh cookie alone still means a live session; the server clears it once it stops honouring it.
  if (cookieStore.has("access_token") || cookieStore.has("refresh_token")) {
    redirect("/dashboard");
  }

  // If not authenticated, show the public page (login/register)
  return <>{children}</>;
}
