import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import type { ChatCompletionContentPart } from "openai/resources/chat/completions.js";
import type { z } from "zod";
import { config } from "../config.js";

const TIMEOUT_MS = 20_000;
/** Room for some thinking, which counts as output, and 15 items. */
const MAX_TOKENS = 4_000;

/** The model could not be reached, refused, or answered with something unusable. */
export class NutritionAiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NutritionAiError";
  }
}

export type AiTask = "vision" | "text";

const modelFor = (task: AiTask) =>
  (task === "text" && config.NUTRITION_AI_TEXT_MODEL) ||
  config.NUTRITION_AI_VISION_MODEL;

/** True when a key and a model are set. Without them the app runs and hides every AI control. */
export const isAiConfigured = () =>
  Boolean(config.NUTRITION_AI_API_KEY && config.NUTRITION_AI_VISION_MODEL);

let client: OpenAI | null = null;

/** Made on first use, so a server without a key still starts. */
function getClient(): OpenAI {
  client ??= new OpenAI({
    apiKey: config.NUTRITION_AI_API_KEY,
    baseURL: config.NUTRITION_AI_BASE_URL,
    timeout: TIMEOUT_MS,
    maxRetries: 0,
  });
  return client;
}

interface JsonRequest<T> {
  task: AiTask;
  system: string;
  content: string | ChatCompletionContentPart[];
  schema: z.ZodType<T>;
  schemaName: string;
}

/**
 * Asks the model for JSON in the given shape. Works with any OpenAI-compatible provider.
 * The answer is validated here as well, because not every provider honours the schema.
 */
export async function completeJson<T>({
  task,
  system,
  content,
  schema,
  schemaName,
}: JsonRequest<T>): Promise<T> {
  const model = modelFor(task);
  if (!model) {
    throw new NutritionAiError("No model is configured");
  }

  let answer: string;
  try {
    const completion = await getClient().chat.completions.create({
      model,
      max_tokens: MAX_TOKENS,
      messages: [
        { role: "system", content: system },
        { role: "user", content },
      ],
      response_format: zodResponseFormat(schema, schemaName),
      ...config.NUTRITION_AI_EXTRA_BODY,
    });
    answer = completion.choices[0]?.message?.content ?? "";
  } catch (error) {
    if (error instanceof OpenAI.APIError) {
      throw new NutritionAiError(
        `Provider error ${error.status ?? "without status"}: ${error.message}`,
      );
    }
    throw error;
  }

  try {
    return schema.parse(JSON.parse(answer));
  } catch (error) {
    throw new NutritionAiError(
      `Unusable answer: ${error instanceof Error ? error.message : error}`,
    );
  }
}
