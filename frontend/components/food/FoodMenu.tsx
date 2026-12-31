"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ChartLineIcon,
  CookingPotIcon,
  EllipsisIcon,
  TargetIcon,
} from "lucide-react";
import Link from "next/link";

/** The rest of Food, behind the header's `⋯`. */
export function FoodMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="More food screens">
          <EllipsisIcon className="size-6" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild className="min-h-11">
          <Link href="/food/recipes/new">
            <CookingPotIcon /> New recipe
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link href="/food/targets">
            <TargetIcon /> Goal and targets
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link href="/food/check-in">
            <ChartLineIcon /> Weight and check-in
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
