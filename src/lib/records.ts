import "server-only";
import type { LinkRecord } from "./record-type";

/** Sample data. These homes, conveyancers and dates are invented. */
const RECORDS: Record<string, LinkRecord[]> = {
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
};

export const recordsFor = (slug: string): LinkRecord[] => RECORDS[slug] ?? [];

export const findRecord = (slug: string, home: string) => recordsFor(slug).find((r) => r.home === home);
