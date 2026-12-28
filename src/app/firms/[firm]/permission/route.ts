import type { NextRequest } from "next/server";
import { findConveyancer } from "@/lib/conveyancers";
import { readPermission, savePermission, visitOf } from "@/lib/permission";
import { isStep, type Permission, step } from "@/lib/permission-rules";
import { factToShare } from "@/lib/records";

const headers = { "Cache-Control": "no-store" };
const refuse = (status: number, error: string) => Response.json({ error }, { status, headers });

/** The fact itself is shown only once there is a request for the client to decide on. */
const forClient = (now: Permission) => Response.json({ ...now, ...(now.state !== "needed" && { fact: factToShare }) }, { headers });

const asksClients = async (params: Promise<{ firm: string }>) =>
  findConveyancer((await params).firm)?.shares === "with permission";

export async function GET(request: NextRequest, { params }: RouteContext<"/firms/[firm]/permission">) {
  if (!(await asksClients(params))) return refuse(404, "Not found");
  return forClient(await readPermission(visitOf(request)));
}

export async function POST(request: NextRequest, { params }: RouteContext<"/firms/[firm]/permission">) {
  if (!(await asksClients(params))) return refuse(404, "Not found");
  const visit = visitOf(request);
  const body = await request.json().catch(() => null);
  if (!visit || !isStep(body?.step)) return refuse(400, "This request isn’t complete.");
  const now = await readPermission(visit);
  const next = step(now, body.step, typeof body.asked_by === "string" ? body.asked_by.slice(0, 200) : undefined);
  if (next !== now) await savePermission(visit, next);
  return forClient(next);
}
