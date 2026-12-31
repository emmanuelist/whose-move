import "server-only";
import { type Permission, WITHOUT_ASKING } from "./permission-rules";
import type { FirmRecord, LinkRecord } from "./record-type";

/** Sample data. These homes, conveyancers and dates are invented. */
const RECORDS: Record<string, FirmRecord[]> = {
  "alder-finch": [
    {
      home: "14 Mill Lane",
      conveyancer: "Alder & Finch",
      waiting_on_another_conveyancer: true,
      waiting_for: {
        item: "confirmation that 3 Orchard Close is ready to exchange",
        from_home: "3 Orchard Close",
        from_conveyancer: "Briarwood Law",
        since: "2026-12-16",
      },
      our_own_outstanding_work: [],
      updated_on: "2026-12-18",
    },
    {
      home: "52 Harbour View",
      conveyancer: "Alder & Finch",
      waiting_on_another_conveyancer: true,
      waiting_for: {
        item: "confirmation that 8 Church Street is ready to exchange",
        from_home: "8 Church Street",
        from_conveyancer: "Dunmore Legal",
        since: "2026-12-14",
      },
      our_own_outstanding_work: [],
      updated_on: "2026-12-18",
    },
  ],
  "briarwood-law": [
    {
      home: "3 Orchard Close",
      conveyancer: "Briarwood Law",
      typed_note: "Everything our end is done. We can’t go further until we hear from Copperfield & Co.",
      updated_on: "2026-12-17",
    },
  ],
  "copperfield-co": [
    {
      home: "27 Station Road",
      conveyancer: "Copperfield & Co",
      waiting_on_another_conveyancer: true,
      waiting_for: {
        item: "confirmation that 8 Church Street is ready to exchange",
        from_home: "8 Church Street",
        from_conveyancer: "Dunmore Legal",
        since: "2026-12-15",
      },
      our_own_outstanding_work: [],
      updated_on: "2026-12-18",
    },
  ],
};

/** 8 Church Street's file. Only the client's own page shows what is outstanding until the client has agreed. */
const HELD: LinkRecord = {
  home: "8 Church Street",
  conveyancer: "Dunmore Legal",
  waiting_on_another_conveyancer: false,
  waiting_for: null,
  our_own_outstanding_work: [{ item: "Signed contract not yet returned", who_must_act: "Our client", since: "2026-12-11" }],
  updated_on: "2026-12-18",
};

const held = ({ state, contract_returned }: Permission): FirmRecord => {
  const { home, conveyancer, updated_on } = HELD;
  if (state !== "granted") return { home, conveyancer, updated_on, permission: state };
  return { ...HELD, permission: "granted", ...(contract_returned && { our_own_outstanding_work: [] }) };
};

/** What this conveyancer can say now. Without a permission passed in, nothing locked comes out. */
export const recordsFor = (slug: string, permission: Permission = WITHOUT_ASKING): FirmRecord[] =>
  slug === "dunmore-legal" ? [held(permission)] : (RECORDS[slug] ?? []);

/** What the client would be sharing. Only the client's own page shows this. */
export const [factToShare] = HELD.our_own_outstanding_work;
