"use client";

import { OwnFoodForm } from "@/components/food/OwnFoodForm";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function NewFood() {
  return <OwnFoodForm initialName={useSearchParams().get("name") ?? ""} />;
}

export default function NewFoodPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 pb-12">
      <Suspense>
        <NewFood />
      </Suspense>
    </div>
  );
}
