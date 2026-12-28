// The one thing this site's agent can do: read a home's record from this site's own server.
// The record also travels as private data, so a calling page can show it without trusting
// the wording of anyone's model.
const inWords = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

const LOCKED = {
  needed: "We can't say what this home is waiting for without our client's permission.",
  asked: "We have asked our client for permission to share this, and they haven't answered yet.",
  refused: "Our client has chosen to keep this private.",
};

// What the model reads: the same record, with dates already written out so it can't garble them.
export function forReading({ home, permission, typed_note, waiting_on_another_conveyancer, waiting_for, our_own_outstanding_work }) {
  if (LOCKED[permission]) return { home, permission, answer: LOCKED[permission] };
  if (typed_note) return { home, typed_note };
  const dated = (entry) => entry && { ...entry, since: inWords.format(new Date(entry.since)) };
  return {
    home,
    waiting_on_another_conveyancer,
    waiting_for: dated(waiting_for),
    our_own_outstanding_work: our_own_outstanding_work.map(dated),
  };
}

const plain = (address) => address.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** A visitor's own id, when their page sent one, picks which copy of the sample they see. */
export const visitHeader = (visit) => (typeof visit === "string" && visit ? { "x-visit": visit } : {});

export function registerLinkStatus(actions, { name, conveyancer, homes, availability, asksClient }) {
  actions.register({
    name,
    description: `Read ${conveyancer}'s record for one home: what it is waiting for, from which conveyancer, since when, and any work of ${conveyancer}'s own that is outstanding.`,
    effect: "read",
    availability,
    callerOrigins: availability === "bridge" ? ["*"] : [],
    slyData: { reads: asksClient ? ["visit"] : [], writes: Object.values(homes) },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["home"],
      properties: { home: { type: "string", maxLength: 120, description: "The address, exactly as the caller wrote it." } },
    },
    execute: async ({ home: asked }, { signal, slyData } = {}) => {
      // This code decides whether the home is ours. A model given only our addresses to pick
      // from would answer about the wrong one.
      const home = Object.keys(homes).find((address) => plain(address) === plain(asked));
      if (!home) return { we_act_for_this_home: false, home: asked, answer: `${conveyancer} does not act for ${asked}.` };
      const response = await fetch(`/record?home=${encodeURIComponent(home)}`, { cache: "no-store", signal, headers: visitHeader(slyData?.visit) });
      if (!response.ok) throw new Error(`${conveyancer}'s record for ${home} could not be read. Try again.`);
      const record = await response.json();
      return { we_act_for_this_home: true, ...forReading(record), sly_data: { [homes[home]]: record } };
    },
  });
}
