"use client";

import { RecipeForm } from "@/components/food/RecipeForm";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function NewRecipe() {
  return <RecipeForm initialName={useSearchParams().get("name") ?? ""} />;
}

export default function NewRecipePage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-12">
      <Suspense>
        <NewRecipe />
      </Suspense>
    </div>
  );
}
