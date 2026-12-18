
import mongoose, { Schema, models, model } from "mongoose";
import type { SearchDoc } from "./types";

const uri = process.env.MONGODB_URI;

const g = globalThis as unknown as {
  _mongoose?: Promise<typeof mongoose>;
};

export async function connectDB() {
  if (!uri) {
    throw new Error("MONGODB_URI is not set");
  }

  g._mongoose ??= mongoose.connect(uri, {
    bufferCommands: false,
  });

  return g._mongoose;
}

function asIso(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "string") {
    return value;
  }

  return new Date().toISOString();
}

export function serializeSearch(
  doc: Record<string, unknown>,
): SearchDoc {
  return {
    _id: String(doc._id),
    params: doc.params as SearchDoc["params"],
    status: doc.status as SearchDoc["status"],

    steps: Array.isArray(doc.steps)
      ? (doc.steps as SearchDoc["steps"])
      : [],

    stats: doc.stats as SearchDoc["stats"],

    listings: Array.isArray(doc.listings)
      ? (doc.listings as SearchDoc["listings"])
      : [],

    results: doc.results as SearchDoc["results"],

    error:
      typeof doc.error === "string"
        ? doc.error
        : undefined,

    createdAt: asIso(doc.createdAt),
  };
}

const SearchSchema = new Schema(
  {
    params: {
      type: Schema.Types.Mixed,
      required: true,
    },

    status: {
      type: String,
      enum: [
        "queued",
        "running",
        "completed",
        "failed",
      ],
      default: "queued",
      index: true,
    },

    steps: {
      type: [
        {
          agent: String,
          message: String,
          at: String,
          _id: false,
        },
      ],
      default: [],
    },

    stats: {
      type: Schema.Types.Mixed,
    },

    // All collected listings, including verification data
    listings: {
      type: Schema.Types.Mixed,
      default: [],
    },

    // Final comparison results
    results: {
      type: Schema.Types.Mixed,
    },

    error: {
      type: String,
    },
  },
  {
    timestamps: true,
  },
);

export const SearchModel =
  models.Search || model("Search", SearchSchema);
