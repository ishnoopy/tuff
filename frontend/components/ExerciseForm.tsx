"use client";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MUSCLES } from "@/components/ExerciseBrowser";
import { ExerciseFormValues } from "@/hooks/query/useExercise";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";

interface ExerciseFormProps {
  form: UseFormReturn<ExerciseFormValues>;
  onSubmit: (values: ExerciseFormValues) => void;
  onCancel: () => void;
  isPending: boolean;
  submitLabel?: string;
}

/** Fields for a custom exercise; the caller owns the form state and the mutation. */
export function ExerciseForm({
  form,
  onSubmit,
  onCancel,
  isPending,
  submitLabel = "Create Exercise",
}: ExerciseFormProps) {
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Exercise Name *</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., Bench Press"
                  className="h-12 "
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description (optional)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Describe the exercise..."
                  className=""
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notes (optional)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Any additional notes (form cues, tips, etc.)"
                  className=""
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex gap-3 justify-between">
          <FormField
            control={form.control}
            name="mechanic"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Mechanic *</FormLabel>
                <FormControl>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a mechanic" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="compound">Compound</SelectItem>
                      <SelectItem value="isolation">Isolation</SelectItem>
                      <SelectItem value="accessory">Accessory</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="equipment"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Equipment *</FormLabel>
                <FormControl>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select equipment" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="barbell">Barbell</SelectItem>
                      <SelectItem value="dumbbell">Dumbbell</SelectItem>
                      <SelectItem value="cable">Cable</SelectItem>
                      <SelectItem value="machine">Machine</SelectItem>
                      <SelectItem value="bodyweight">Bodyweight</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="primaryMuscles"
          render={({ field }) => {
            const selected = field.value ?? [];

            return (
              <FormItem>
                <FormLabel>Muscles worked (optional)</FormLabel>
                <FormControl>
                  <div
                    role="group"
                    aria-label="Muscles worked"
                    className="flex flex-wrap gap-2"
                  >
                    {MUSCLES.map((name) => {
                      // Stored lowercase, which is what the library's muscle filter matches on.
                      const value = name.toLowerCase();
                      const active = selected.includes(value);

                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            field.onChange(
                              active
                                ? selected.filter((muscle) => muscle !== value)
                                : [...selected, value],
                            )
                          }
                          className={cn(
                            "h-11 cursor-pointer rounded-full border px-4 text-sm font-extrabold outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                            active
                              ? "border-secondary bg-secondary text-secondary-foreground"
                              : "border-border bg-card text-foreground hover:bg-muted",
                          )}
                        >
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            );
          }}
        />
        <FormField
          control={form.control}
          name="restTime"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Rest Time (seconds) *</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g., 60"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  className="h-12  text-center font-semibold w-24"
                  {...field}
                  value={field.value || ""}
                  onChange={(e) => {
                    field.onChange(Number(e.target.value));
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex gap-3 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className=""
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending} className=" gap-2">
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitLabel}
          </Button>
        </div>
      </form>
    </Form>
  );
}
