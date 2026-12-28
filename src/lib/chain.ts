import type { LinkRecord } from "./record-type";

/** The sample house chain, in street order. */
export const CHAIN = [
  { home: "14 Mill Lane", conveyancer: "Alder & Finch" },
  { home: "3 Orchard Close", conveyancer: "Briarwood Law" },
  { home: "27 Station Road", conveyancer: "Copperfield & Co" },
  { home: "8 Church Street", conveyancer: "Dunmore Legal" },
  { home: "52 Harbour View", conveyancer: "Alder & Finch" },
];
export const MY_HOME = CHAIN[0];

export type ReadRecord = LinkRecord & { read_at: string };
export type Records = Record<string, ReadRecord>;
export type Blocker = { home: string; item: string; since: string };
export type Walk = {
  /** complete: the last home waits on nobody. unread: we have no record for `home`. */
  state: "complete" | "unread" | "loop";
  home: string;
  path: string[];
  blockers: Blocker[];
};

/** Follows the conveyancers' own records from home to home. It never reads a model's words. */
export function walk(records: Records, start: string): Walk {
  const path: string[] = [];
  const blockers: Blocker[] = [];
  for (let home = start; ; ) {
    if (path.includes(home)) return { state: "loop", home, path, blockers };
    const record = Object.hasOwn(records, home) ? records[home] : undefined;
    if (!record) return { state: "unread", home, path, blockers };
    path.push(home);
    for (const { item, since } of record.our_own_outstanding_work) blockers.push({ home, item, since });
    if (!record.waiting_for) return { state: "complete", home, path, blockers };
    home = record.waiting_for.from_home;
  }
}

export const conveyancerFor = (home: string) => CHAIN.find((link) => link.home === home)?.conveyancer;

export const questionFor = (home: string) => `What is ${home} waiting for, from which conveyancer, and since when?`;
