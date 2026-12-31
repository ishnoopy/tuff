"use client";

import { Chip, ChipRow } from "@/components/food/Chip";
import { FormHeader } from "@/components/food/FormHeader";
import { NumberTile } from "@/components/food/NumberTile";
import { PhotoButton } from "@/components/food/PhotoButton";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { draftProblem, useAiQuota, useReadLabel } from "@/hooks/query/useAiDraft";
import {
  type OwnFood,
  useCreateOwnFood,
  useEditOwnFood,
} from "@/hooks/query/useOwnFoods";
import { useGoBack } from "@/hooks/useGoBack";
import { parseNumber } from "@/lib/food/amounts";
import { formatNumber, kcalFromMacros } from "@/lib/food/macros";
import {
  checkLabel,
  createObjectId,
  perHundredFrom,
  perHundredProblem,
} from "@/lib/food/ownFood";
import { leaveForSearch } from "@/lib/food/searchHandoff";
import type { Macros } from "@/lib/food/types";
import { CameraIcon } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

const formSchema = z
  .object({
    name: z.string().trim().min(1, "Add a name.").max(200),
    brand: z.string().trim().max(80),
    per: z.enum(["serving", "hundred"]),
    servingGrams: z.string(),
    servingLabel: z.string().trim().max(40),
    kcal: z.string(),
    protein: z.string(),
    carbs: z.string(),
    fat: z.string(),
    fiber: z.string(),
  })
  .superRefine((values, context) => {
    const grams = parseNumber(values.servingGrams);
    if (values.per === "serving" && !grams) {
      return context.addIssue({
        code: "custom",
        path: ["servingGrams"],
        message: "Serving size needs grams.",
      });
    }
    const label = labelOf(values);
    if (label.kcal <= 0) {
      return context.addIssue({
        code: "custom",
        path: ["kcal"],
        message: "Add kcal, or the macros so we can work it out.",
      });
    }
    const problem = perHundredProblem(
      perHundredFrom(label, values.per === "serving" ? (grams ?? 100) : 100),
    );
    if (problem) {
      context.addIssue({ code: "custom", path: ["kcal"], message: problem });
    }
  });

type FormValues = z.infer<typeof formSchema>;

/** The numbers as printed. Empty calories are worked out from the macros. */
function labelOf(
  values: Pick<FormValues, "kcal" | "protein" | "carbs" | "fat" | "fiber">,
): Macros {
  const grams = {
    proteinG: parseNumber(values.protein) ?? 0,
    carbsG: parseNumber(values.carbs) ?? 0,
    fatG: parseNumber(values.fat) ?? 0,
  };
  return {
    kcal: parseNumber(values.kcal) ?? kcalFromMacros(grams),
    ...grams,
    fiberG: parseNumber(values.fiber),
  };
}

const NUMBER_FIELDS = [
  ["kcal", "kcal", undefined],
  ["protein", "Protein", "g"],
  ["carbs", "Carbs", "g"],
  ["fat", "Fat", "g"],
  ["fiber", "Fiber", "g"],
] as const;

interface OwnFoodFormProps {
  /** Set when editing. */
  food?: OwnFood;
  /** What was typed in search. */
  initialName?: string;
}

/** Puts a label into the user's own foods. Typed the way the label reads, stored per 100 g. */
export function OwnFoodForm({ food, initialName = "" }: OwnFoodFormProps) {
  const goBack = useGoBack("/food");
  const create = useCreateOwnFood();
  const { update, archive } = useEditOwnFood();
  const [serving] = food?.servings ?? [];

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: food?.name ?? initialName,
      brand: food?.brand ?? "",
      per: food ? "hundred" : "serving",
      servingGrams: serving ? String(serving.grams) : "",
      servingLabel: serving?.label ?? "",
      kcal: food ? String(food.perHundred.kcal) : "",
      protein: food ? String(food.perHundred.proteinG) : "",
      carbs: food ? String(food.perHundred.carbsG) : "",
      fat: food ? String(food.perHundred.fatG) : "",
      fiber: food ? String(food.perHundred.fiberG ?? "") : "",
    },
  });
  const { errors } = form.formState;
  const values = useWatch({ control: form.control }) as FormValues;
  const label = labelOf(values);
  const check = checkLabel(label.kcal, label);
  // After a refused save, each change is checked again, so a fixed problem disappears at once.
  const setField = (name: keyof FormValues, value: string) =>
    form.setValue(name, value, { shouldValidate: form.formState.isSubmitted });
  const setKcal = (kcal: number) =>
    setField("kcal", String(Math.round(kcal)));

  const quota = useAiQuota();
  const readLabel = useReadLabel();
  const fillFrom = (photo: Blob) =>
    readLabel.mutate(photo, {
      onSuccess: (read) => {
        if (!read) {
          toast.error("Couldn't read that label. Try closer, in good light.");
          return;
        }
        const filled = {
          name: values.name || read.name,
          brand: values.brand || read.brand,
          per: read.per,
          servingGrams: read.servingGrams,
          servingLabel: read.servingLabel,
          kcal: read.kcal,
          protein: read.proteinG,
          carbs: read.carbsG,
          fat: read.fatG,
          fiber: read.fiberG,
        };
        for (const [name, value] of Object.entries(filled)) {
          setField(name as keyof FormValues, String(value ?? ""));
        }
        toast("Filled in. Check it against the label before you save.");
      },
      onError: (error) =>
        toast.error(draftProblem(error, quota?.dailyCap ?? 0)),
    });

  const submit = (submitted: FormValues) => {
    const grams = parseNumber(submitted.servingGrams);
    const values: Omit<OwnFood, "id"> = {
      name: submitted.name,
      brand: submitted.brand,
      perHundred: perHundredFrom(
        labelOf(submitted),
        submitted.per === "serving" ? (grams ?? 100) : 100,
      ),
      servings: grams
        ? [{ label: submitted.servingLabel || "serving", grams }]
        : [],
      isEstimate: food?.isEstimate ?? false,
    };

    if (food) {
      update.mutate(
        { id: food.id, ...values },
        {
          onSuccess: () => {
            toast.success("Saved. Past entries keep their old values.");
            goBack();
          },
        },
      );
      return;
    }
    const id = createObjectId();
    // No message: search opens the new food at once, which says the same.
    create({ id, ...values });
    leaveForSearch({ foodKey: `food:${id}` });
    goBack();
  };

  return (
    <Form {...form}>
      <form className="space-y-4" onSubmit={form.handleSubmit(submit)}>
        <FormHeader
          title={food ? "Edit food" : "New food"}
          action={
            <Button type="submit">
              {update.isPending ? "Saving…" : "Save"}
            </Button>
          }
        />

        {!food && quota?.isAvailable && (
          <PhotoButton
            quota={quota}
            variant="outline"
            className="h-12 w-full"
            disabled={readLabel.isPending}
            onPhoto={fillFrom}
          >
            <CameraIcon />
            {readLabel.isPending ? "Reading the label…" : "Snap the label"}
          </PhotoButton>
        )}

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="px-2 font-extrabold">Name</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  autoFocus={!field.value}
                  autoComplete="off"
                  enterKeyHint="next"
                />
              </FormControl>
              <FormMessage className="px-2" />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="brand"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="px-2 font-extrabold">
                Brand (optional)
              </FormLabel>
              <FormControl>
                <Input {...field} autoComplete="off" enterKeyHint="next" />
              </FormControl>
            </FormItem>
          )}
        />

        <fieldset className="space-y-2">
          <legend className="mb-2 px-2 text-sm font-extrabold">
            The label&apos;s numbers are for
          </legend>
          <ChipRow>
            <Chip
              pressed={values.per === "serving"}
              onClick={() => setField("per", "serving")}
            >
              One serving
            </Chip>
            <Chip
              pressed={values.per === "hundred"}
              onClick={() => setField("per", "hundred")}
            >
              100 g
            </Chip>
          </ChipRow>
          <div className="grid grid-cols-2 gap-2">
            <NumberTile
              label="Serving"
              unit="g"
              value={values.servingGrams}
              onChange={(grams) => setField("servingGrams", grams)}
              placeholder={values.per === "serving" ? "30" : "none"}
            />
            <Input
              {...form.register("servingLabel")}
              aria-label="What one serving is called"
              placeholder="Called: pack, scoop…"
              autoComplete="off"
              enterKeyHint="next"
              className="h-16 rounded-[24px]"
            />
          </div>
          <FieldProblem message={errors.servingGrams?.message} />
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="mb-2 px-2 text-sm font-extrabold">
            {values.per === "serving" ? "In one serving" : "In 100 g"}
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {NUMBER_FIELDS.map(([name, text, unit]) => (
              <NumberTile
                key={name}
                label={text}
                unit={unit}
                value={values[name]}
                onChange={(value) => setField(name, value)}
                placeholder={
                  name === "kcal" && label.kcal > 0
                    ? String(label.kcal)
                    : name === "fiber"
                      ? "?"
                      : "0"
                }
              />
            ))}
          </div>
          <FieldProblem message={errors.kcal?.message} />
          {/* A hint, never a block: labels round, and fiber and alcohol do not fit the sum. */}
          <div
            aria-live="polite"
            className="flex min-h-11 flex-wrap items-center gap-2 px-2 text-sm font-medium"
          >
            {values.kcal !== "" && check?.kind === "fine" && (
              <p>Macros add up to {formatNumber(check.macroKcal)} kcal.</p>
            )}
            {values.kcal !== "" && check?.kind === "off" && (
              <>
                <p>
                  Macros add up to {formatNumber(check.macroKcal)} kcal, not{" "}
                  {formatNumber(label.kcal)}.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setKcal(check.macroKcal)}
                >
                  Use {formatNumber(check.macroKcal)}
                </Button>
              </>
            )}
            {values.kcal !== "" && check?.kind === "kilojoules" && (
              <>
                <p>Looks like kJ.</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setKcal(check.kcal)}
                >
                  Convert to {formatNumber(check.kcal)} kcal
                </Button>
              </>
            )}
          </div>
        </fieldset>

        {food && (
          <Button
            type="button"
            variant="ghost"
            className="text-destructive"
            onClick={() =>
              archive.mutate(food.id, {
                onSuccess: () => {
                  toast("Food removed. Past entries are kept.");
                  goBack();
                },
              })
            }
          >
            Remove this food
          </Button>
        )}
      </form>
    </Form>
  );
}

function FieldProblem({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="px-2 text-sm font-medium text-destructive">
      {message}
    </p>
  );
}
