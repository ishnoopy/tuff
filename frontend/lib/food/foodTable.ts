import { api } from "@/lib/api";
import type { Food, FoodSource } from "@/lib/food/types";

/** One food as the server sends it. Mirrors `FoodRow` in the backend's `food.service.ts`; change both together. */
type FoodRow = [
  id: string,
  source: FoodSource,
  name: string,
  aliases: string[],
  kcal: number,
  proteinG: number,
  carbsG: number,
  fatG: number,
  fiberG: number | null,
  ediblePct: number,
  servings: [label: string, grams: number][],
];

interface StoredTable {
  version: string;
  foods: FoodRow[];
}

// Cache Storage, because the table would eat into the 5 MB localStorage that unsent saves need.
// The service worker clears only its own "tuff-shell-" caches, so this one survives a deploy.
const CACHE_NAME = "tuff-data-food-table";
const CACHE_KEY = "/food-table.json";

function decodeFoodRow(row: FoodRow): Food {
  const [id, source, name, aliases, kcal, proteinG, carbsG, fatG, fiberG, ediblePct, servings] = row;
  return {
    key: `food:${id}`,
    itemType: "food",
    id,
    source,
    name,
    aliases,
    perHundred: { kcal, proteinG, carbsG, fatG, fiberG },
    servings: servings.map(([label, grams]) => ({ label, grams })),
    ediblePct,
    isEstimate: false,
  };
}

// Undefined outside https and localhost, such as a phone opening the dev server by IP.
const hasCacheStorage = () => typeof caches !== "undefined";

async function readStored(): Promise<StoredTable | null> {
  if (!hasCacheStorage()) return null;
  const response = await (await caches.open(CACHE_NAME)).match(CACHE_KEY);
  return response ? ((await response.json()) as StoredTable) : null;
}

/** Asks for a newer table and stores it. Null when the known version is current. */
async function download(knownVersion?: string): Promise<StoredTable | null> {
  const query = knownVersion ? `?v=${encodeURIComponent(knownVersion)}` : "";
  const { data } = await api.get<{
    data: { version: string; foods: FoodRow[] | null };
  }>(`/api/nutrition/foods/table${query}`);
  if (!data.foods) return null;

  const table = { version: data.version, foods: data.foods };
  if (hasCacheStorage()) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(CACHE_KEY, new Response(JSON.stringify(table)));
  }
  return table;
}

/**
 * Loads the shared food table: the stored copy at once, so search never waits for signal.
 * `onNewer` runs later if the server has a newer one.
 */
export async function loadFoodTable(
  onNewer: (foods: Food[]) => void,
): Promise<Food[]> {
  const stored = await readStored();
  if (!stored) {
    const table = await download();
    return (table?.foods ?? []).map(decodeFoodRow);
  }

  download(stored.version)
    .then((newer) => {
      if (newer) onNewer(newer.foods.map(decodeFoodRow));
    })
    .catch((error: unknown) => {
      console.warn(
        "Could not check for a newer food table:",
        error instanceof Error ? error.message : error,
      );
    });
  return stored.foods.map(decodeFoodRow);
}
