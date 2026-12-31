"use client";

import { useUser } from "@/app/providers";
import { countPendingBumps, useMutuals } from "@/hooks/query/useBuddies";
import { getStats } from "@/hooks/query/useStats";
import { canUseFood } from "@/lib/food/access";
import { api } from "@/lib/api";
import { clearOfflineCache } from "@/lib/offlineQueue";
import { queryClient } from "@/lib/query-client";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  ClipboardListIcon,
  ChartBarIcon,
  ChevronUpIcon,
  UsersIcon,
  DumbbellIcon,
  HomeIcon,
  LibraryIcon,
  LogOutIcon,
  MessageCircleIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
  UtensilsIcon,
  WrenchIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { WebHaptics } from "web-haptics";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

/** Focused tasks with their own save button; the nav would sit on top of it. */
const TASK_ROUTES = /\/add$|^\/food\/(targets|foods|recipes|check-in)/;

interface Plan {
  id: string;
  title: string;
  description?: string;
}

const logout = async () => {
  return api.delete("/api/auth/logout");
};

export default function BottomNav({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading: isUserLoading } = useUser();
  const { setTheme, resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollYRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const hapticsRef = useRef<WebHaptics | null>(null);

  useEffect(() => {
    hapticsRef.current = new WebHaptics();

    return () => {
      hapticsRef.current?.destroy();
      hapticsRef.current = null;
    };
  }, []);

  const triggerPressHapticFeedback = () => {
    void hapticsRef.current?.trigger("selection");
  };

  // Check if user has any plans
  const { data: plansData } = useQuery({
    queryKey: ["plans"],
    queryFn: () => api.get<{ data: Plan[] }>("/api/plans"),
    staleTime: 30000, // Cache for 30 seconds
  });

  const hasNoPlans = !plansData?.data || plansData.data.length === 0;

  const { data: mutuals } = useMutuals(user?.username);
  const pendingBumps = countPendingBumps(mutuals);
  const hasNutrition = canUseFood(user);
  // Food takes the Buddies tab, so the bump signal moves to the account menu that now holds Buddies.
  const showBumpOnProfile =
    hasNutrition && pendingBumps > 0 && !pathname.startsWith("/buddies");

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      // Cached data and queued saves belong to the account that made them.
      clearOfflineCache();
      localStorage.removeItem("logFormDrafts");
      localStorage.removeItem("activeWorkoutId");
      localStorage.removeItem("activeExerciseId");
      router.push("/login");
    },
    onError: (error) => {
      console.error("Failed to logout", error);
      // Still clear user state and redirect even if request fails
      // Cached data and queued saves belong to the account that made them.
      clearOfflineCache();
      router.push("/login");
    },
  });

  const handleSignOut = () => {
    logoutMutation.mutate();
  };

  const navItems = [
    { href: "/dashboard", icon: HomeIcon, label: "Home" },
    hasNutrition
      ? { href: "/food", icon: UtensilsIcon, label: "Food" }
      : {
          href: "/buddies",
          icon: UsersIcon,
          label: "Buddies",
          showPulse: pendingBumps > 0,
        },
    {
      href: "/plans",
      icon: DumbbellIcon,
      label: "Plans",
      showPulse: hasNoPlans,
    },
    {
      href: "/coach",
      icon: MessageCircleIcon,
      label: "Coach",
      isCenter: true,
      requiresPioneer: true,
    },
    { href: "/log", icon: ClipboardListIcon, label: "Log" },
    // A tab the user cannot open is a dead slot, so it only appears once it works.
  ].filter((item) => !item.requiresPioneer || user?.isPioneer);

  useEffect(() => {
    if (typeof window === "undefined") return;

    lastScrollYRef.current = window.scrollY;

    const onScroll = () => {
      if (rafRef.current != null) return;

      rafRef.current = window.requestAnimationFrame(() => {
        const currentY = window.scrollY;
        const lastY = lastScrollYRef.current;

        if (currentY < 16) {
          setIsVisible(true);
        } else if (currentY > lastY + 10) {
          setIsVisible(false);
        } else if (currentY < lastY - 10) {
          setIsVisible(true);
        }

        lastScrollYRef.current = currentY;
        rafRef.current = null;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafRef.current != null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  // The tabs depend on the account, so showing them early would swap one under a thumb.
  if (TASK_ROUTES.test(pathname) || isUserLoading) return null;

  return (
    <motion.nav
      aria-label="Main"
      initial={{ y: 100 }}
      animate={{ y: isVisible ? 0 : 80 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className={cn(
        "fixed bottom-0 left-0 right-0 z-50 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3 sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
        className,
      )}
      style={{ pointerEvents: isVisible ? "auto" : "none" }}
    >
      <div className="mx-auto max-w-2xl rounded-full border border-sidebar-border bg-sidebar p-2 shadow-lg">
        <div className="flex justify-around items-center gap-1 px-1">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const showPulse = item.showPulse && !isActive;
            const isDisabled = item.requiresPioneer && !user?.isPioneer;

            const navContent = (
              <motion.div
                whileHover={{ scale: isDisabled ? 1 : 1.05 }}
                whileTap={{ scale: isDisabled ? 1 : 0.95 }}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 px-2 transition-colors relative font-black",
                  isDisabled
                    ? "opacity-50 cursor-not-allowed text-sidebar-foreground/50"
                    : isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground"
                      : "text-sidebar-foreground hover:text-sidebar-accent-foreground",
                )}
              >
                {/* Icon with relative positioning to show badge */}
                <div className="relative">
                  <item.icon className="h-5 w-5 relative z-10" />
                  {showPulse && (
                    <span className="absolute -top-0.5 -right-1 z-20 size-2.5 rounded-full bg-primary ring-2 ring-sidebar" />
                  )}
                </div>

                <span className="text-[10px] leading-none font-bold relative z-10 sm:text-xs">
                  {item.label}
                </span>

                {isActive && !isDisabled && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-sidebar-primary-foreground rounded-full mx-auto w-1/2"
                    initial={false}
                    animate={{ opacity: 1 }}
                    transition={{
                      layout: {
                        type: "spring",
                        stiffness: 500,
                        damping: 30,
                      },
                    }}
                  />
                )}
              </motion.div>
            );

            if (isDisabled) {
              return (
                <div key={item.href} className="flex-1 relative">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div>{navContent}</div>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={8}>
                      <p>Coming soon</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex-1 relative rounded-full"
                aria-current={isActive ? "page" : undefined}
                onPointerDown={() => {
                  // The nav itself keeps plans and buddies fresh, so only Home's data is worth a head start.
                  if (item.href === "/dashboard" && !isActive) {
                    void queryClient.prefetchQuery({
                      queryKey: ["stats"],
                      queryFn: getStats,
                    });
                  }
                }}
                onClick={triggerPressHapticFeedback}
              >
                {navContent}
              </Link>
            );
          })}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={triggerPressHapticFeedback}
                aria-label={
                  showBumpOnProfile
                    ? `Account menu, ${pendingBumps} waiting on a bump back`
                    : "Account menu"
                }
                className={cn(
                  "flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full py-1.5 px-2 transition-colors font-black",
                  pathname.startsWith("/profile")
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground hover:text-sidebar-accent-foreground",
                )}
              >
                <div className="relative">
                  {user?.avatar ? (
                    <Image
                      src={user.avatar}
                      alt="Profile"
                      width={22}
                      height={22}
                      className="rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-5 w-5" />
                  )}
                  {showBumpOnProfile && (
                    <span className="absolute -top-0.5 -right-1 z-20 size-2.5 rounded-full bg-primary ring-2 ring-sidebar" />
                  )}
                  <span className="absolute -bottom-1 -right-1 z-10 inline-flex size-4 items-center justify-center rounded-full border border-sidebar-border bg-sidebar-primary">
                    <ChevronUpIcon className="size-3 text-sidebar-primary-foreground" />
                  </span>
                </div>
                <span className="text-[10px] leading-none font-bold sm:text-xs">
                  Profile
                </span>
              </motion.button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 rounded-lg">
              <DropdownMenuItem asChild>
                <Link
                  href="/profile"
                  className="cursor-pointer rounded-lg"
                  onClick={triggerPressHapticFeedback}
                >
                  <UserIcon className="mr-2 h-4 w-4" /> Profile
                </Link>
              </DropdownMenuItem>

              {hasNutrition && (
                <DropdownMenuItem asChild>
                  <Link
                    href="/buddies"
                    className="cursor-pointer rounded-lg"
                    onClick={triggerPressHapticFeedback}
                  >
                    <UsersIcon className="mr-2 h-4 w-4" /> Buddies
                    {pendingBumps > 0 && (
                      <span className="ml-auto rounded-full bg-primary px-2 font-mono text-xs font-semibold tabular-nums text-primary-foreground">
                        {pendingBumps}
                      </span>
                    )}
                  </Link>
                </DropdownMenuItem>
              )}

              <DropdownMenuItem asChild>
                <Link
                  href="/library"
                  className="cursor-pointer rounded-lg"
                  onClick={triggerPressHapticFeedback}
                >
                  <LibraryIcon className="mr-2 h-4 w-4" /> Library
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link
                  href="/utility"
                  className="cursor-pointer rounded-lg"
                  onClick={triggerPressHapticFeedback}
                >
                  <WrenchIcon className="mr-2 h-4 w-4" /> Utility
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link
                  href="/stats"
                  className="cursor-pointer rounded-lg"
                  onClick={triggerPressHapticFeedback}
                >
                  <ChartBarIcon className="mr-2 h-4 w-4" /> Stats
                </Link>
              </DropdownMenuItem>

              <DropdownMenuItem asChild>
                <Link
                  href="/feedback"
                  className="cursor-pointer rounded-lg"
                  onClick={triggerPressHapticFeedback}
                >
                  <MessageCircleIcon className="mr-2 h-4 w-4" /> Feedback
                </Link>
              </DropdownMenuItem>

              {/* <DropdownMenuItem
                onClick={() => {
                  triggerPressHapticFeedback();
                  setTheme(isDark ? "light" : "dark");
                }}
                className="cursor-pointer rounded-lg"
              >
                {isDark ? (
                  <SunIcon className="mr-2 h-4 w-4" />
                ) : (
                  <MoonIcon className="mr-2 h-4 w-4" />
                )}
                {isDark ? "Light mode" : "Dark mode"}
              </DropdownMenuItem> */}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  triggerPressHapticFeedback();
                  handleSignOut();
                }}
                disabled={logoutMutation.isPending}
                variant="destructive"
                className="cursor-pointer rounded-lg"
              >
                <LogOutIcon className="mr-2 h-4 w-4" />
                {logoutMutation.isPending ? "Signing out..." : "Sign out"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </motion.nav>
  );
}
