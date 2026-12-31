type About = { home: string; conveyancer: string; updated_on: string };

/** What one conveyancer's own record says about one home in a chain. */
export type LinkRecord = About & {
  waiting_on_another_conveyancer: boolean;
  waiting_for: { item: string; from_home: string; from_conveyancer: string; since: string | null } | null;
  our_own_outstanding_work: { item: string; who_must_act: string; since: string }[];
  /** Set only when the client agreed to share this. */
  permission?: "granted";
  /** Set only when this was read from a typed note: the note, word for word. */
  typed_note?: string;
  /** Set when a note doesn't say whether the conveyancer's own side is done. */
  side_unclear?: true;
};

/** A conveyancer who keeps no fields, only a sentence. */
export type TypedNote = About & { typed_note: string };

/** All a conveyancer says until its client agrees. It never hints at what is being held back. */
export type LockedRecord = About & { permission: "needed" | "asked" | "refused" };

export type FirmRecord = LinkRecord | TypedNote | LockedRecord;

export const isLinkRecord = (record: FirmRecord): record is LinkRecord => "our_own_outstanding_work" in record;
export const isLocked = (record: FirmRecord): record is LockedRecord => !isLinkRecord(record) && "permission" in record;

export const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso));

/** Keeps an address, a name or a date on one line. */
export const whole = (text: string) => text.replaceAll(" ", "\u00a0");

/** Keeps a name like "Alder & Finch" together, in text that may wrap anywhere else. */
export const tied = (text: string) => text.replaceAll(" & ", "\u00a0&\u00a0");
