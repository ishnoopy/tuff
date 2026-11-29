import { api } from "@/lib/api";
import { IPlan } from "@/types";
import { MutationFunction, QueryFunction, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";

export const createPlanSchema = z.object({
  title: z.string().min(1, { message: "Title is required" }),
  description: z.string().optional(),
  workouts: z.array(z.string()).min(0).optional(),
});

export type CreatePlanFormValues = z.infer<typeof createPlanSchema>;

export const useGetPlan = ({
  id,
  queryKey,
}: {
  id: string;
  queryKey: string[];
}) => {
  const getPlan: QueryFunction<{ data: IPlan }> = () => {
    return api.get<{ data: IPlan }>(`/api/plans/${id}`);
  };

  const { data, isLoading, error } = useQuery({
    queryKey: queryKey ?? ["plan", id],
    queryFn: getPlan,
    enabled: !!id,
  });

  return { data: data?.data, isLoading, error };
}

export const useUpdatePlan = ({
  id,
  enableToast = true,
  queryKey,
}: {
  id: string;
  enableToast?: boolean;
  queryKey: string[];
}) => {
  const queryClient = useQueryClient();
  const updatePlan: MutationFunction<{ data: IPlan }, { title?: string; description?: string }> = (values) => {
    return api.patch<{ data: IPlan }>(`/api/plans/${id}`, values);
  };

  const { mutate, isPending, error } = useMutation({
    mutationFn: updatePlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKey ?? ["plan", id] });
      if (enableToast) {
        toast.success("Plan updated");
      }
    },
    onError: (error) => {
      if (enableToast) {
        toast.error(error instanceof Error ? error.message : "Failed to update plan");
      }
    },
  });

  return { mutate, isPending, error: error as Error };
}

export const useDeletePlan = ({
  id,
  enableToast = true,
  onSuccess,
  onError,
  queryKey,
}: {
  id: string;
  enableToast?: boolean;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
  queryKey: string[];
}) => {
  const queryClient = useQueryClient();
  const deletePlan: MutationFunction<void, string> = (planId) => {
    return api.delete(`/api/plans/${planId}`);
  };

  const { mutate, isPending, error } = useMutation({
    mutationFn: deletePlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKey ?? ["plan", id] });
      if (enableToast) {
        toast.success("Plan deleted");
      }
      onSuccess?.();
    },
    onError: (error: Error) => {
      if (enableToast) {
        toast.error(error instanceof Error ? error.message : "Failed to delete plan");
      }
      onError?.(error);
    },
  });

  return { mutate, isPending, error: error };
}

export const useCreatePlan = ({
  enableToast = true,
  onSuccess,
  onError,
  queryKey,
}: {
  enableToast?: boolean;
  onSuccess?: (response: { data: IPlan }) => void;
  onError?: (error: Error) => void;
  queryKey: string[];
}) => {
  const queryClient = useQueryClient();
  const createPlan: MutationFunction<{ data: IPlan }, CreatePlanFormValues> = (values) => {
    return api.post<{ data: IPlan }>("/api/plans", values);
  };

  const { mutate, isPending, error } = useMutation({
    mutationFn: createPlan,
    onSuccess: (response: { data: IPlan }) => {
      queryClient.invalidateQueries({ queryKey: queryKey ?? ["plans"] });
      if (enableToast) {
        toast.success("Plan created successfully");
      }
      onSuccess?.(response);
    },
    onError: (error: Error) => {
      if (enableToast) {
        toast.error(error instanceof Error ? error.message : "Failed to create plan");
      }
      onError?.(error);
    },
  });

  return { mutate, isPending, error: error };
};

type PlansCache = { data: Array<{ id: string }> };

/**
 * Saves a new order for the plan list.
 * Reorders the cached list first so the move shows instantly, and puts it back if the save fails.
 */
export const useReorderPlans = () => {
  const queryClient = useQueryClient();

  const { mutate, isPending } = useMutation({
    mutationFn: (planIds: string[]) =>
      api.patch<{ data: IPlan[] }>("/api/plans/order", { planIds }),
    onMutate: async (planIds) => {
      await queryClient.cancelQueries({ queryKey: ["plans"] });
      const previous = queryClient.getQueryData<PlansCache>(["plans"]);

      queryClient.setQueryData<PlansCache>(["plans"], (current) => {
        if (!current) return current;
        const byId = new Map(current.data.map((plan) => [plan.id, plan]));
        return {
          ...current,
          data: planIds.flatMap((planId) => byId.get(planId) ?? []),
        };
      });

      return { previous };
    },
    onError: (error: Error, _planIds, context) => {
      queryClient.setQueryData(["plans"], context?.previous);
      toast.error(
        error instanceof Error ? error.message : "Couldn't save the new order",
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["plans"] });
    },
  });

  return { mutate, isPending };
};
