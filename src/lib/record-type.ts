/** What one conveyancer's own record says about one home in a chain. */
export type LinkRecord = {
  home: string;
  conveyancer: string;
  waiting_on_another_conveyancer: boolean;
  waiting_for: { item: string; from_home: string; from_conveyancer: string; since: string } | null;
  our_own_outstanding_work: { item: string; who_must_act: string; since: string }[];
  updated_on: string;
};

export const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso));
