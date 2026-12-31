"use client";

import { EmptyState } from "@/components/EmptyState";
import { FormHeader } from "@/components/food/FormHeader";
import { OwnFoodForm } from "@/components/food/OwnFoodForm";
import { Skeleton } from "@/components/ui/skeleton";
import { useOwnFoods } from "@/hooks/query/useOwnFoods";
import { useParams } from "next/navigation";

export default function EditFoodPage() {
  const { id } = useParams<{ id: string }>();
  const { foods, isPending } = useOwnFoods();
  const food = foods.find((candidate) => candidate.id === id);

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-12">
      {food ? (
        <OwnFoodForm key={food.id} food={food} />
      ) : (
        <>
          <FormHeader title="Edit food" />
          {isPending ? (
            <div aria-busy="true" className="space-y-2">
              <span className="sr-only">Loading food</span>
              <Skeleton className="h-11 rounded-full" />
              <Skeleton className="h-64 rounded-[28px]" />
            </div>
          ) : (
            <EmptyState
              title="Food not found"
              description="It may have been removed. Entries you logged with it are kept."
            />
          )}
        </>
      )}
    </div>
  );
}
