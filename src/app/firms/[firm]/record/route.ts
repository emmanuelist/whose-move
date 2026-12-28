import type { NextRequest } from "next/server";
import { findRecord } from "@/lib/records";

/** One home's record, read now. Only this site's own pages can read it; others ask its agent. */
export async function GET(request: NextRequest, { params }: RouteContext<"/firms/[firm]/record">) {
  const { firm } = await params;
  const record = findRecord(firm, request.nextUrl.searchParams.get("home") ?? "");
  const headers = { "Cache-Control": "no-store" };
  if (!record) return Response.json({ error: "We don't act for that home." }, { status: 404, headers });
  return Response.json({ ...record, read_at: new Date().toISOString() }, { headers });
}
