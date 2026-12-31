import mongoose from "mongoose";
import { parseArgs } from "node:util";
import { config } from "../config.js";
import FoodModel, { type IFoodModel } from "../models/food.model.js";

const BATCH_SIZE = 500;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "mongo"]);

export type MappedFood = { doc: IFoodModel } | { skip: string };

export interface ImportOptions {
  path: string;
  limit: number;
  apply: boolean;
  allowRemote: boolean;
}

/** Reads the flags every food import shares: --path, --limit, --apply, --allow-remote. */
export function readImportOptions(args: string[]): ImportOptions {
  const { values } = parseArgs({
    args,
    options: {
      path: { type: "string" },
      limit: { type: "string" },
      apply: { type: "boolean", default: false },
      "allow-remote": { type: "boolean", default: false },
    },
  });
  if (!values.path) {
    throw new Error("Pass --path to the downloaded source");
  }
  const limit = values.limit ? Number(values.limit) : Infinity;
  if (!(limit > 0)) {
    throw new Error("--limit must be a number above 0");
  }
  return {
    path: values.path,
    limit,
    apply: values.apply,
    allowRemote: values["allow-remote"],
  };
}

/** Refuses to write to a database that is not on this machine unless told to. */
export function assertWritable(hosts: string[], allowRemote: boolean) {
  const remote = hosts.filter((host) => !LOCAL_HOSTS.has(host));
  if (remote.length > 0 && !allowRemote) {
    throw new Error(
      `${remote.join(", ")} is not local. Pass --allow-remote to write to it.`,
    );
  }
}

/** Every host named in a connection string. Read from the string, so the check runs before connecting. */
export function hostsOf(dbUrl: string): string[] {
  const authority = dbUrl.replace(/^mongodb(\+srv)?:\/\//, "").split(/[/?]/)[0];
  return authority
    .slice(authority.lastIndexOf("@") + 1)
    .split(",")
    .map((host) => host.replace(/:\d+$/, "").replace(/^\[|\]$/g, ""));
}

/**
 * Writes mapped foods, or only reports them on a dry run.
 * Safe to re-run: `{source, source_id}` finds the same food again and keeps its _id,
 * so entries that point at it stay valid. Each batch is stored before the next starts.
 */
export async function runFoodImport(
  mapped: MappedFood[],
  options: ImportOptions,
) {
  const hosts = hostsOf(config.DB_URL);
  if (options.apply) {
    assertWritable(hosts, options.allowRemote);
  }

  const docs = mapped.flatMap((row) => ("doc" in row ? [row.doc] : []));
  const skipped = new Map<string, number>();
  for (const row of mapped) {
    if ("skip" in row) {
      skipped.set(row.skip, (skipped.get(row.skip) ?? 0) + 1);
    }
  }

  const { pathname } = new URL(config.DB_URL.replace(/,[^/]*/, ""));
  console.log(`DB: ${hosts.join(",")}${pathname}`);
  console.log(`Read ${mapped.length}, usable ${docs.length}`);
  console.log("Skipped:", Object.fromEntries(skipped));
  console.log(JSON.stringify(docs.slice(0, 3), null, 2));

  if (!options.apply) {
    console.log("Dry run, nothing written. Re-run with --apply to write.");
    return;
  }

  await mongoose.connect(config.DB_URL);
  await FoodModel.init();
  for (let start = 0; start < docs.length; start += BATCH_SIZE) {
    const batch = docs.slice(start, start + BATCH_SIZE);
    const result = await FoodModel.bulkWrite(
      batch.map((doc) => ({
        updateOne: {
          filter: { source: doc.source, source_id: doc.source_id },
          update: { $set: doc },
          upsert: true,
        },
      })),
      { ordered: false },
    );
    console.log(
      `Rows ${start + 1}-${start + batch.length}: ${result.upsertedCount} new, ${result.matchedCount} already there`,
    );
  }
}
