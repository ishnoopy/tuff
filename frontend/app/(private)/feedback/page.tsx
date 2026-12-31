"use client";

import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Bug,
  Coffee,
  Lightbulb,
  Loader2,
  MessageSquareText,
  Send,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";
import { useUser } from "../../providers";

type FeedbackCategory = "general" | "bug" | "feature";

interface Feedback {
  id: string;
  userId: string;
  category: FeedbackCategory;
  message: string;
  createdAt: string;
}

const MIN_LENGTH = 10;
const MAX_LENGTH = 1000;

const categories: Record<
  FeedbackCategory,
  { label: string; Icon: LucideIcon; prompt: string }
> = {
  general: {
    label: "Thought",
    Icon: MessageSquareText,
    prompt: "What's working for you, and what isn't?",
  },
  bug: {
    label: "Bug",
    Icon: Bug,
    prompt: "What did you do, what happened, and what did you expect instead?",
  },
  feature: {
    label: "Idea",
    Icon: Lightbulb,
    prompt: "What would you like TUFF to do, and when would you use it?",
  },
};

const categoryOrder: FeedbackCategory[] = ["general", "bug", "feature"];

export default function FeedbackPage() {
  const { user } = useUser();
  const [category, setCategory] = useState<FeedbackCategory>("general");
  const [message, setMessage] = useState("");
  const queryClient = useQueryClient();

  const { data: feedbackData, isLoading: isLoadingFeedback } = useQuery({
    queryKey: ["feedbacks"],
    queryFn: () => api.get<{ data: Feedback[] }>("/api/feedbacks"),
  });
  const feedbacks = feedbackData?.data ?? [];

  const submitFeedbackMutation = useMutation({
    mutationFn: (payload: { category: FeedbackCategory; message: string }) =>
      api.post("/api/feedbacks", payload),
    onSuccess: () => {
      setMessage("");
      setCategory("general");
      queryClient.invalidateQueries({ queryKey: ["feedbacks"] });
      toast.success("Got it. Thanks for making TUFF better.");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't send that. Your message is still here, so try again.",
      );
    },
  });

  const length = message.trim().length;
  const charactersShort = Math.max(0, MIN_LENGTH - length);
  const charactersLeft = MAX_LENGTH - message.length;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (charactersShort > 0) return;
    submitFeedbackMutation.mutate({ category, message });
  };

  return (
    <div className="min-h-screen pb-nav">
      <div className="mx-auto max-w-2xl p-4">
        <PageHeader
          title="Feedback"
          subtitle="Tell us what works, what breaks, and what should come next."
        />

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-sm"
        >
          <fieldset>
            <legend className="mb-2 text-sm font-black">
              What kind of feedback?
            </legend>
            <div
              role="radiogroup"
              aria-label="Feedback type"
              className="grid grid-cols-3 gap-2"
            >
              {categoryOrder.map((value) => {
                const { label, Icon } = categories[value];
                const isActive = value === category;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={isActive}
                    onClick={() => setCategory(value)}
                    className={cn(
                      "flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full border text-sm font-extrabold outline-none transition-colors duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      // Selection uses the app's one "selected" look; gold, green and red each mean something else here.
                      isActive
                        ? "border-secondary bg-secondary text-secondary-foreground"
                        : "border-border bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="message" className="text-sm font-black">
              {categories[category].prompt}
            </Label>
            <Textarea
              id="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="min-h-36 resize-y"
              maxLength={MAX_LENGTH}
              aria-describedby="message-hint"
              required
            />
            <p
              id="message-hint"
              aria-live="polite"
              className="text-xs font-medium text-muted-foreground"
            >
              {charactersShort > 0 && length > 0
                ? `${charactersShort} more ${charactersShort === 1 ? "character" : "characters"} so we have something to go on.`
                : charactersLeft <= 100
                  ? `${charactersLeft} characters left.`
                  : "A sentence or two is plenty."}
            </p>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={submitFeedbackMutation.isPending || charactersShort > 0}
          >
            {submitFeedbackMutation.isPending ? (
              <Loader2
                className="animate-spin motion-reduce:animate-none"
                aria-hidden
              />
            ) : (
              <Send aria-hidden />
            )}
            {submitFeedbackMutation.isPending ? "Sending…" : "Send feedback"}
          </Button>
        </form>

        <section aria-labelledby="sent-feedback" className="mt-8">
          <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
            <h2 id="sent-feedback" className="text-lg font-black">
              {user?.isPioneer ? "From everyone" : "What you've sent"}
            </h2>
            {feedbacks.length > 0 && (
              <p className="text-sm font-medium text-muted-foreground">
                {feedbacks.length} {feedbacks.length === 1 ? "note" : "notes"}
              </p>
            )}
          </div>

          {isLoadingFeedback ? (
            <div
              aria-hidden
              className="divide-y divide-border rounded-3xl border border-border bg-card px-5"
            >
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="space-y-2 py-4">
                  <div className="h-3 w-1/4 animate-pulse rounded bg-muted motion-reduce:animate-none" />
                  <div className="h-4 w-4/5 animate-pulse rounded bg-muted/70 motion-reduce:animate-none" />
                </div>
              ))}
            </div>
          ) : feedbacks.length > 0 ? (
            <ul className="divide-y divide-border rounded-3xl border border-border bg-card px-5">
              {feedbacks.map((feedback) => {
                const { label, Icon } = categories[feedback.category];
                return (
                  <li key={feedback.id} className="py-4">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-black text-foreground">
                        <Icon className="size-3.5" aria-hidden />
                        {label}
                      </span>
                      <span aria-hidden>·</span>
                      <time dateTime={feedback.createdAt}>
                        {format(new Date(feedback.createdAt), "MMM d, h:mm a")}
                      </time>
                      {user?.isPioneer && (
                        <span className="font-mono">{feedback.userId}</span>
                      )}
                    </p>
                    <p className="mt-1.5 max-w-[65ch] whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {feedback.message}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-3xl border border-dashed border-border px-5 py-8 text-center text-sm font-medium text-muted-foreground">
              Nothing sent yet. Anything you send shows up here, so you can see
              it landed.
            </p>
          )}
        </section>

        <footer className="mt-8 flex flex-col items-center gap-2 text-center text-xs font-medium text-muted-foreground">
          <p>
            Built by Aldrin Guasa. Visit{" "}
            <Link
              href="https://aldringuasa-portfolio.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              my portfolio
            </Link>
            .
          </p>
          <p className="inline-flex items-center gap-1.5">
            <Coffee className="size-3.5" aria-hidden />
            Buy me a coffee · GCash 09455739860
          </p>
        </footer>
      </div>
    </div>
  );
}
