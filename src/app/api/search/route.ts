
import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB, SearchModel, serializeSearch } from "@/lib/db";
import { inngest } from "@/inngest/client";

const schema = z.object({
  searchMode: z.enum(["single", "all"]).default("single"),

  model: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .regex(/iphone/i, "Model must be an iPhone"),

  storage: z.string().max(10).optional(),

  conditions: z
    .array(z.enum(["new", "used", "refurbished"]))
    .min(1),

  countries: z
    .array(z.enum(["us", "gb", "ae", "cn", "ss"]))
    .min(1),

  maxBudget: z.number().positive().optional(),

  currency: z.string().length(3),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(
    await req.json().catch(() => null),
  );

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Invalid search",
      },
      { status: 400 },
    );
  }

  try {
    await connectDB();

    const doc = await SearchModel.create({
      params: parsed.data,
      status: "queued",
    });

    try {
      await inngest.send({
        name: "iphone/search.requested",
        data: {
          searchId: String(doc._id),
        },
      });
    } catch {
      await SearchModel.updateOne(
        { _id: doc._id },
        {
          status: "failed",
          error:
            "Could not reach the Inngest workflow service.",
        },
      );

      return NextResponse.json(
        {
          error:
            "The workflow service is unreachable. Is the Inngest dev server running?",
        },
        { status: 502 },
      );
    }

    return NextResponse.json(
      { id: String(doc._id) },
      { status: 202 },
    );
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message },
      { status: 500 },
    );
  }
}

export async function GET() {
  try {
    await connectDB();

    const docs = await SearchModel.find(
      {},
      "params status stats createdAt steps error",
    )
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return NextResponse.json({
      searches: docs.map((doc) => serializeSearch(doc as Record<string, unknown>)),
    });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message },
      { status: 500 },
    );
  }
}
