import type { NextRequest } from "next/server";
import { findConveyancer } from "@/lib/conveyancers";
import { readPermission, visitOf } from "@/lib/permission";
import { recordsFor } from "@/lib/records";

/** One home's record, read now. Only this site's own pages can read it; others ask its agent. */
export async function GET(request: NextRequest, { params }: RouteContext<"/firms/[firm]/record">) {
  const { firm } = await params;
  const permission = findConveyancer(firm)?.shares === "with permission" ? await readPermission(visitOf(request)) : undefined;
  const home = request.nextUrl.searchParams.get("home");
  const record = recordsFor(firm, permission).find((r) => r.home === home);
  const headers = { "Cache-Control": "no-store" };
  if (!record) return Response.json({ error: "We don't act for that home." }, { status: 404, headers });
  return Response.json({ ...record, read_at: new Date().toISOString() }, { headers });
}
