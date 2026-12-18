import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { connectDB, SearchModel, serializeSearch } from "@/lib/db";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }
  try {
    await connectDB();
    const doc = await SearchModel.findById(id, "-listings").lean();
    return doc
      ? NextResponse.json({
          search: serializeSearch(doc as Record<string, unknown>),
        })
      : NextResponse.json({ error: "Not found" }, { status: 404 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
