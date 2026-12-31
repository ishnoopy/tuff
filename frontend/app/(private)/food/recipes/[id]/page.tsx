"use client";

import { EmptyState } from "@/components/EmptyState";
import { FormHeader } from "@/components/food/FormHeader";
import { RecipeForm } from "@/components/food/RecipeForm";
import { Skeleton } from "@/components/ui/skeleton";
import { useRecipes } from "@/hooks/query/useRecipes";
import { useParams } from "next/navigation";

export default function EditRecipePage() {
  const { id } = useParams<{ id: string }>();
  const { recipes, isPending } = useRecipes();
  const recipe = recipes.find((candidate) => candidate.id === id);

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pb-12">
      {recipe ? (
        <RecipeForm key={recipe.id} recipe={recipe} />
      ) : (
        <>
          <FormHeader title="Edit recipe" />
          {isPending ? (
            <div aria-busy="true" className="space-y-2">
              <span className="sr-only">Loading recipe</span>
              <Skeleton className="h-11 rounded-full" />
              <Skeleton className="h-64 rounded-[28px]" />
              <Skeleton className="h-36 rounded-[28px]" />
            </div>
          ) : (
            <EmptyState
              title="Recipe not found"
              description="It may have been removed. Entries you logged with it are kept."
            />
          )}
        </>
      )}
    </div>
  );
}
