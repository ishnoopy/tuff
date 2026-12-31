import { api, ApiError } from "@/lib/api";
import { localDateOf } from "@/lib/food/dates";
import type { DraftItem } from "@/lib/food/mealDraft";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const AI_QUOTA_KEY = ["aiQuota"] as const;

export interface AiQuota {
  /** False without a key on the server; every AI control is then left out. */
  isAvailable: boolean;
  dailyCap: number;
  remaining: number;
}

/** What to draft a meal from. */
export type MealSource =
  | { kind: "text"; text: string }
  | { kind: "photo"; photo: Blob; note: string };

/** Numbers copied off a label. Null where nothing was printed. */
export interface LabelDraft {
  name: string | null;
  brand: string | null;
  per: "serving" | "hundred";
  servingLabel: string | null;
  servingGrams: number | null;
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
}

const today = () => localDateOf(new Date());

function photoForm(photo: Blob, note?: string): FormData {
  const form = new FormData();
  form.append("localDate", today());
  form.append("image", photo, "photo.jpg");
  if (note) form.append("note", note);
  return form;
}

/** Hook for whether AI drafts exist, and how many are left today. Undefined until known. */
export const useAiQuota = () =>
  useQuery({
    queryKey: AI_QUOTA_KEY,
    queryFn: async () =>
      (
        await api.get<{ data: AiQuota }>(
          `/api/nutrition/ai/quota?localDate=${today()}`,
        )
      ).data,
  }).data;

/** A draft needs an answer now, so nothing is queued and a dead connection fails at once. */
const useAiCall = <Result, Input>(call: (input: Input) => Promise<{ data: Result }>) => {
  const queryClient = useQueryClient();
  return useMutation<Result, Error, Input>({
    mutationFn: async (input) => (await call(input)).data,
    networkMode: "always",
    retry: false,
    onSettled: () => queryClient.invalidateQueries({ queryKey: AI_QUOTA_KEY }),
  });
};

/** Hook to turn text or a photo into foods with weights. Logs nothing. */
export const useDraftMeal = () =>
  useAiCall<DraftItem[], MealSource>((source) =>
    source.kind === "text"
      ? api.post("/api/nutrition/ai/text", {
          localDate: today(),
          text: source.text,
        })
      : api.postForm(
          "/api/nutrition/ai/meal-photo",
          photoForm(source.photo, source.note),
        ),
  );

/** Hook to copy the numbers off a label photo. Null when it cannot be read. */
export const useReadLabel = () =>
  useAiCall<LabelDraft | null, Blob>((photo) =>
    api.postForm("/api/nutrition/ai/label", photoForm(photo)),
  );

export const capMessage = (dailyCap: number) =>
  `That's today's ${dailyCap} estimates. Search and Quick add still work.`;

/** Why a draft failed, in the user's terms. */
export function draftProblem(error: Error, dailyCap: number): string {
  if (error instanceof ApiError) {
    return error.status === 403 ? capMessage(dailyCap) : "That didn't go through.";
  }
  return "Drafts need a connection.";
}
