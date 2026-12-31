"use client";

import { useGoBack } from "@/hooks/useGoBack";
import { ArrowLeftIcon } from "lucide-react";
import { Button } from "./ui/button";

/** Goes back like the phone's own gesture. `href` is where to go if the screen was opened directly. */
export default function BackButton({ href }: { href: string }) {
  const goBack = useGoBack(href);

  return (
    <Button className="mb-4 w-fit" variant="outline" onClick={goBack}>
      <ArrowLeftIcon />
      Back
    </Button>
  );
}
