import "server-only";
import { getCache } from "@vercel/functions";
import { type Permission, WITHOUT_ASKING } from "./permission-rules";

/** Each visitor has their own copy of the sample, under a random id made in their browser. */
export const visitOf = (request: Request) => {
  const id = request.headers.get("x-visit") ?? "";
  return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ? id : null;
};

// This store may forget. That is safe here: a forgotten answer means permission is needed again.
const store = () => getCache({ namespace: "whose-move-permission" });
const A_DAY = 24 * 60 * 60;

export const readPermission = async (visit: string | null): Promise<Permission> =>
  (visit && ((await store().get(visit)) as Permission | null)) || WITHOUT_ASKING;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Saves an answer and waits for it to settle. For about half a second after a change the store
 * can still give the old value, and a client's "no" must count from the moment we confirm it.
 */
export async function savePermission(visit: string, permission: Permission) {
  await store().set(visit, permission, { ttl: A_DAY, name: "permission" });
  if (!process.env.VERCEL) return;
  for (let settled = 0, tries = 0; settled < 4 && tries < 12; tries++) {
    await pause(200);
    const now = await readPermission(visit);
    settled = now.state === permission.state && now.contract_returned === permission.contract_returned ? settled + 1 : 0;
  }
}
