"use client";

import { canUseFood } from "@/lib/food/access";
import { useUser } from "@/app/providers";
import { EmptyState } from "@/components/EmptyState";
import { FoodDay } from "@/components/food/FoodDay";
import {
  DayLogSkeleton,
  DaySummarySkeleton,
} from "@/components/food/FoodDaySkeleton";
import { useNow } from "@/hooks/useNow";
import { useStoreForOffline } from "@/hooks/useStoreForOffline";
import { UtensilsIcon } from "lucide-react";
import { Suspense } from "react";

export default function FoodPage() {
  const { user, isLoading } = useUser();
  const clock = useNow();
  useStoreForOffline("/food");

  if (user && !canUseFood(user)) {
    return (
      <div className="mx-auto max-w-2xl p-4">
        <EmptyState
          icon={UtensilsIcon}
          title="Food isn't on"
          description="Food tracking isn't on for this account."
        />
      </div>
    );
  }

  const skeleton = (
    <div className="mx-auto max-w-2xl space-y-4 p-4 pt-20">
      <DaySummarySkeleton />
      <DayLogSkeleton />
    </div>
  );
  if (!clock || isLoading) return skeleton;

  return (
    <Suspense fallback={skeleton}>
      <FoodDay {...clock} />
    </Suspense>
  );
}
