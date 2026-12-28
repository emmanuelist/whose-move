// Asks this conveyancer's client whether one fact may be shared. The runtime opens this in a
// window of this site's own, so the client answers here and never on the page that asked.
import { forReading, visitHeader } from "./link-status.js";

const send = async (visit, body) => {
  const response = await fetch("/permission", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...visitHeader(visit) },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("The request could not be passed on. Try again.");
  return response.json();
};

const read = async (home, visit) => {
  const response = await fetch(`/record?home=${encodeURIComponent(home)}`, { cache: "no-store", headers: visitHeader(visit) });
  if (!response.ok) throw new Error("The client's answer could not be read. Ask again.");
  return response.json();
};

/** Shows the client's page in this window until they choose. */
const answered = (visit) =>
  new Promise((resolve) => {
    const page = document.createElement("iframe");
    page.title = "The client’s page";
    page.src = `/client#${encodeURIComponent(visit)}`;
    page.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0";
    addEventListener("message", (event) => {
      if (event.source === page.contentWindow && event.origin === location.origin && event.data === "answered") resolve();
    });
    document.body.append(page);
  });

export function registerAskClient(actions, { name, conveyancer, home, key, availability }) {
  actions.register({
    name,
    description: `Ask ${conveyancer}'s client for permission to share what ${home} is waiting for. Call only when the caller asks you to.`,
    effect: "write",
    availability,
    callerOrigins: availability === "bridge" ? ["*"] : [],
    confirmsInWindow: availability === "bridge",
    slyData: { reads: ["visit"], writes: [key] },
    inputSchema: { type: "object", additionalProperties: false, properties: {} },
    execute: async (_args, { slyData, callerOrigin } = {}) => {
      const visit = slyData?.visit;
      if (!visit) return { home, answer: "Someone in the house chain has to ask, from their own page." };
      const { state } = await send(visit, { step: "ask", asked_by: callerOrigin });
      // The server ignores a repeated request, and one made after a refusal.
      if (state === "asked") await answered(visit);
      let record = await read(home, visit);
      // The client has answered by now, so "asked" can only be an old copy. Look again.
      for (let tries = 0; record.permission === "asked" && tries < 6; tries++) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        record = await read(home, visit);
      }
      return { ...forReading(record), sly_data: { [key]: record } };
    },
  });
}
