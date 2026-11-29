import { exercises as guide, getAssetUrl } from "@bryllim/workout-guide";
import mongoose from "mongoose";
import { fileURLToPath } from "url";
import { config } from "../config.js";
import ExerciseModel from "../models/exercise.model.js";
import LogModel from "../models/log.model.js";
import WorkoutModel from "../models/workout.model.js";

type BuiltIn = { _id: unknown; name: string; slug?: string };
type GuideEntry = { slug: string; name: string };

const normalize = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Pairs each guide exercise with the built-in exercise it should overwrite.
 * Slug wins (re-runs), then exact normalized name (first run), else it is new.
 * Reusing the existing document keeps its _id, so workouts and logs keep their history.
 */
export function planSync(builtIns: BuiltIn[], entries: GuideEntry[]) {
  const bySlug = new Map(
    builtIns.filter((e) => e.slug).map((e) => [e.slug, e]),
  );
  const byName = new Map(
    builtIns.filter((e) => !e.slug).map((e) => [normalize(e.name), e]),
  );
  const matches = entries.map((entry) => ({
    entry,
    existing: bySlug.get(entry.slug) ?? byName.get(normalize(entry.name)),
  }));
  const kept = new Set(matches.map((m) => m.existing?._id).filter(Boolean));
  return { matches, toArchive: builtIns.filter((e) => !kept.has(e._id)) };
}

/**
 * Replaces the built-in exercise set with @bryllim/workout-guide.
 * Dry run by default; pass --apply to write. Safe to re-run.
 * User-created exercises (user_id set) are never touched.
 */
async function main() {
  const apply = process.argv.includes("--apply");
  await mongoose.connect(config.DB_URL);

  const builtInFilter = { user_id: { $exists: false } };
  const builtIns = await ExerciseModel.find(builtInFilter)
    .select("name slug")
    .lean();
  const { matches, toArchive } = planSync(builtIns, guide);
  const archiveIds = toArchive.map((e) => e._id);

  const [workoutsAffected, logsAffected] = await Promise.all([
    WorkoutModel.countDocuments({ "exercises.exercise": { $in: archiveIds } }),
    LogModel.countDocuments({ exercise_id: { $in: archiveIds } }),
  ]);

  console.log(`DB: ${mongoose.connection.host}/${mongoose.connection.name}`);
  console.log(`Update in place: ${matches.filter((m) => m.existing).length}`);
  console.log(`Insert new:      ${matches.filter((m) => !m.existing).length}`);
  console.log(
    `Archive (hide):  ${toArchive.length} (still shown in ${workoutsAffected} workouts and ${logsAffected} logs that use them)`,
  );

  if (!apply) {
    console.log("Dry run, nothing written. Re-run with --apply to write.");
    return;
  }

  await ExerciseModel.bulkWrite(
    matches.map(({ entry, existing }) => {
      const full = guide.find((e) => e.slug === entry.slug)!;
      return {
        updateOne: {
          filter: { _id: existing?._id ?? new mongoose.Types.ObjectId() },
          update: {
            $set: {
              name: full.name,
              slug: full.slug,
              equipment: full.equipment.toLowerCase(),
              primary_muscles: [full.primaryMuscle.toLowerCase()],
              secondary_muscles: full.secondaryMuscles.map((m) =>
                m.toLowerCase(),
              ),
              images: full.frames.flatMap(
                (f) => getAssetUrl(full.slug, f.index) ?? [],
              ),
            },
            // The guide has no mechanic; matched exercises keep theirs (and their description).
            $setOnInsert: { mechanic: "other" },
            $unset: { archived_at: "" },
          },
          upsert: true,
        },
      };
    }),
  );
  const archived = await ExerciseModel.updateMany(
    { ...builtInFilter, slug: { $exists: false }, archived_at: null },
    { $set: { archived_at: new Date() } },
  );
  console.log(`Applied. Archived ${archived.modifiedCount}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
    .catch((error: unknown) => {
      console.error("Sync failed:", error);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
