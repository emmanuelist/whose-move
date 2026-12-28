import { type FirmRecord, isLinkRecord, isLocked, type LinkRecord, type TypedNote } from "./record-type.ts";

/** The sample house chain, in street order. */
export const CHAIN = [
  { home: "14 Mill Lane", conveyancer: "Alder & Finch" },
  { home: "3 Orchard Close", conveyancer: "Briarwood Law" },
  { home: "27 Station Road", conveyancer: "Copperfield & Co" },
  { home: "8 Church Street", conveyancer: "Dunmore Legal" },
  { home: "52 Harbour View", conveyancer: "Alder & Finch" },
];
export const MY_HOME = CHAIN[0];

export type ReadRecord = FirmRecord & { read_at: string };
export type Records = Record<string, ReadRecord>;
export type Blocker = { home: string; item: string; since: string };
export type Walk = {
  /**
   * complete: the last home waits on nobody. unread: we have no record for `home`.
   * note: `home` has a typed note nobody has read yet. locked: its client hasn't agreed to share.
   */
  state: "complete" | "unread" | "note" | "locked" | "loop";
  home: string;
  path: string[];
  blockers: Blocker[];
};

const recordOf = (records: Records, home: string) => (Object.hasOwn(records, home) ? records[home] : undefined);

/** Follows the conveyancers' own records from home to home. It never reads a model's words. */
export function walk(records: Records, start: string): Walk {
  const path: string[] = [];
  const blockers: Blocker[] = [];
  for (let home = start; ; ) {
    const at = (state: Walk["state"]): Walk => ({ state, home, path, blockers });
    if (path.includes(home)) return at("loop");
    const record = recordOf(records, home);
    if (!record) return at("unread");
    if (isLocked(record)) return at("locked");
    if (!isLinkRecord(record)) return at("note");
    path.push(home);
    for (const { item, since } of record.our_own_outstanding_work) blockers.push({ home, item, since });
    if (!record.waiting_for) return at("complete");
    home = record.waiting_for.from_home;
  }
}

export const conveyancerFor = (home: string) => CHAIN.find((link) => link.home === home)?.conveyancer;

/** A conveyancer's record counts only for a home that conveyancer acts for. */
export const isTheirs = (record: ReadRecord, conveyancer: string) =>
  record.conveyancer === conveyancer && conveyancerFor(record.home) === conveyancer;

/** The rest of the street is ready once the blocker is in: their own records say their side is done. */
export const isDoneItself = (record: ReadRecord | undefined) =>
  !!record && isLinkRecord(record) && !record.side_unclear && record.our_own_outstanding_work.length === 0;

/** A checked reading of a typed note, as a record. The note itself stays with it, word for word. */
export function fromNote(note: TypedNote & { read_at: string }, reading: { waiting_on: string; own_side_done: boolean }): (LinkRecord & { read_at: string }) | null {
  // A note names a conveyancer, not a home, so it counts only if that leaves one home it could mean.
  const homes = CHAIN.filter((link) => link.conveyancer === reading.waiting_on && link.home !== note.home);
  if (homes.length !== 1) return null;
  return {
    ...note,
    waiting_on_another_conveyancer: true,
    waiting_for: { item: `word from ${reading.waiting_on}`, from_home: homes[0].home, from_conveyancer: reading.waiting_on, since: null },
    our_own_outstanding_work: [],
    ...(!reading.own_side_done && { side_unclear: true }),
  };
}

/** One question about every home named, so one conveyancer is asked once. */
export const questionFor = (...homes: string[]) =>
  homes.length === 1
    ? `What is ${homes[0]} waiting for, from which conveyancer, and since when?`
    : `What are ${homes.join(" and ")} each waiting for, from which conveyancer, and since when?`;

/** The homes in this chain that one conveyancer acts for and we still have no record of. */
export const unreadHomes = (records: Records, conveyancer: string) =>
  CHAIN.filter((link) => link.conveyancer === conveyancer && !recordOf(records, link.home)).map((link) => link.home);

export const firstQuestion = () => questionFor(...unreadHomes({}, MY_HOME.conveyancer));

export const permissionRequest = (home: string) => `Please ask your client for permission to share what ${home} is waiting for.`;
