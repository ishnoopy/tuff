"use client";

import BackButton from "@/components/BackButton";
import { Skeleton } from "@/components/ui/skeleton";
import { useGoBack } from "@/hooks/useGoBack";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { ILog } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { CheckIcon, DumbbellIcon, PlusIcon, XIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

const formSchema = z.object({
  sets: z.array(
    z.object({
      setNumber: z.number().min(1),
      reps: z.number().min(1),
      weight: z.number().min(0),
      notes: z.string().optional(),
    }),
  ),
  rateOfPerceivedExertion: z
    .number()
    .int()
    .min(6)
    .max(10)
    .optional(),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

const fetchLog = async (logId: string) => {
  return api.get<{ data: ILog[] }>(`/api/logs?id=${logId}`);
};

const updateLog = async ({
  logId,
  values,
}: {
  logId: string;
  values: FormValues;
}) => {
  return api.patch(`/api/logs/${logId}`, values);
};

export default function EditLogPage() {
  const params = useParams();
  const goBack = useGoBack("/logs/archive");
  const queryClient = useQueryClient();
  const logId = params.id as string;

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sets: [],
      rateOfPerceivedExertion: undefined,
      notes: "",
    },
  });

  const {
    data: log,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["log", logId],
    queryFn: () => fetchLog(logId),
    enabled: !!logId,
    select: (data) => data.data[0],
  });

  useEffect(() => {
    if (log) {
      form.reset({
        sets: log.sets || [],
        rateOfPerceivedExertion: log.rateOfPerceivedExertion,
        notes: log.notes || "",
      });
    }
  }, [log, form]);

  const updateLogMutation = useMutation({
    mutationFn: updateLog,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["log", logId] });
      toast.success("Log updated successfully");
      goBack();
    },
    onError: (error: Error) => {
      console.error("Failed to update log", error);
      toast.error("Failed to update log. Please try again.");
    },
  });

  const onSubmitInvalid = () => {
    toast.error("Every set needs at least 1 rep");
  };

  function onSubmit(values: FormValues) {
    if (!values.sets || values.sets.length === 0) {
      toast.error("At least one set is required");
      return;
    }
    updateLogMutation.mutate({ logId, values });
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background pb-nav">
        <div className="mx-auto max-w-2xl space-y-6 p-6">
          <BackButton href="/logs/archive" />
          <PageHeader title="Edit Log" />
          <Skeleton
            role="status"
            aria-hidden={false}
            aria-label="Loading this log"
            className="h-96"
          />
        </div>
      </div>
    );
  }

  if (error || !log) {
    return (
      <div className="min-h-screen bg-background pb-nav">
        <div className="p-6 max-w-2xl mx-auto">
          <BackButton href="/logs/archive" />
          <PageHeader
            title="Edit Log"
            subtitle="Log not found or failed to load"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-nav">
      <div className="p-6 max-w-2xl mx-auto space-y-6">
        <BackButton href="/logs/archive" />
        <PageHeader
          title="Edit Log"
          subtitle={`Editing ${log.exerciseId?.name || "workout log"}`}
        />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.1 }}
        >
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-2xl">
                <div className="p-2 bg-secondary rounded-lg">
                  <DumbbellIcon className="h-5 w-5 text-primary" />
                </div>
                {log.exerciseId?.name || "Unknown Exercise"}
              </CardTitle>
              <CardDescription>Update your workout details</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(onSubmit, onSubmitInvalid)}
                  className="space-y-6"
                >
                  <FormField
                    control={form.control}
                    name="sets"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-base font-semibold">
                          Sets
                        </FormLabel>
                        <FormControl>
                          <div className="space-y-2">
                            {field.value &&
                              Array.isArray(field.value) &&
                              field.value.length > 0 &&
                              field.value.map((set, idx) => (
                                <motion.div
                                  key={idx}
                                  initial={{ opacity: 0, x: -20 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: idx * 0.05 }}
                                  className="flex flex-wrap gap-2 items-center bg-muted/30 border border-border/50 rounded-lg p-2.5 hover:bg-muted/50 transition-colors"
                                >
                                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-muted text-foreground font-bold text-sm shrink-0">
                                    {idx + 1}
                                  </div>
                                  <Input
                                    type="number"
                                    inputMode="numeric"
                                    aria-label="Reps"
                                    placeholder="Reps"
                                    value={set.reps || ""}
                                    onChange={(e) => {
                                      const sets = field.value?.slice() || [];
                                      sets[idx] = {
                                        ...sets[idx],
                                        setNumber: idx + 1,
                                        reps: Number(e.target.value),
                                      };
                                      field.onChange(sets);
                                    }}
                                    className="w-20"
                                  />
                                  <span className="text-muted-foreground">
                                    ×
                                  </span>
                                  <Input
                                    type="number"
                                    step="0.5"
                                    inputMode="decimal"
                                    aria-label="Weight (kg)"
                                    placeholder="kg"
                                    value={set.weight ?? ""}
                                    onChange={(e) => {
                                      const sets = field.value?.slice() || [];
                                      sets[idx] = {
                                        ...sets[idx],
                                        weight: Number(e.target.value),
                                      };
                                      field.onChange(sets);
                                    }}
                                    className="w-20"
                                  />
                                  <Input
                                    placeholder="Notes"
                                    value={set.notes || ""}
                                    onChange={(e) => {
                                      const sets = field.value?.slice() || [];
                                      sets[idx] = {
                                        ...sets[idx],
                                        notes: e.target.value,
                                      };
                                      field.onChange(sets);
                                    }}
                                    aria-label="Set notes"
                                    className="order-last basis-full"
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Remove set ${idx + 1}`}
                                    className="ml-auto size-11 shrink-0"
                                    onClick={() => {
                                      const sets = field.value?.slice() || [];
                                      sets.splice(idx, 1);
                                      // Renumber remaining sets
                                      sets.forEach((s, i) => {
                                        s.setNumber = i + 1;
                                      });
                                      field.onChange(sets);
                                    }}
                                  >
                                    <XIcon className="h-4 w-4" />
                                  </Button>
                                </motion.div>
                              ))}

                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="w-full border-dashed hover:border-solid hover:bg-primary/5 transition-all"
                              onClick={() => {
                                const currentSets = Array.isArray(field.value)
                                  ? field.value.slice()
                                  : [];
                                field.onChange([
                                  ...currentSets,
                                  {
                                    setNumber: currentSets.length + 1,
                                    reps: 0,
                                    weight: 0,
                                    notes: "",
                                  },
                                ]);
                              }}
                            >
                              <PlusIcon className="h-4 w-4 mr-2" />
                              Add Set
                            </Button>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="rateOfPerceivedExertion"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          Rate of Perceived Exertion (RPE) - Optional
                        </FormLabel>
                        <FormControl>
                          <div className="grid grid-cols-5 gap-2">
                            {[6, 7, 8, 9, 10].map((rpe) => (
                              <Button
                                key={rpe}
                                type="button"
                                variant={
                                  field.value === rpe ? "default" : "outline"
                                }
                                onClick={() => field.onChange(rpe)}
                                className="flex flex-col h-auto py-2"
                              >
                                <span className="text-lg font-bold">{rpe}</span>
                                <span className="text-[10px]">
                                  {rpe === 6 && "Easy"}
                                  {rpe === 7 && "Moderate"}
                                  {rpe === 8 && "Hard"}
                                  {rpe === 9 && "Very Hard"}
                                  {rpe === 10 && "Max"}
                                </span>
                              </Button>
                            ))}
                          </div>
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
                        <FormLabel>Workout Notes (optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="How did the workout feel? Any observations?"
                            {...field}
                            rows={3}
                            className="resize-none"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex gap-3 pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      className="flex-1"
                      onClick={goBack}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={updateLogMutation.isPending}
                      size="lg"
                      className="flex-1 gap-2"
                    >
                      {updateLogMutation.isPending ? (
                        <>
                          <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          Updating...
                        </>
                      ) : (
                        <>
                          <CheckIcon className="h-4 w-4" />
                          Update Log
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
