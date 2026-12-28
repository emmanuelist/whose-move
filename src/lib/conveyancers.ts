/** The sample conveyancers. Each one's site is served at its own web address (see next.config.ts). */
export type Conveyancer = {
  slug: string;
  /** The agent network's name, as other websites call it. */
  network: string;
  name: string;
  homes: string[];
  /** What this site can say: a full record, only a sentence someone typed, or nothing until its client agrees. */
  shares: "record" | "note" | "with permission";
};

export const CONVEYANCERS: Conveyancer[] = [
  {
    slug: "alder-finch",
    network: "alder_finch",
    name: "Alder & Finch",
    homes: ["14 Mill Lane", "52 Harbour View"],
    shares: "record",
  },
  {
    slug: "briarwood-law",
    network: "briarwood_law",
    name: "Briarwood Law",
    homes: ["3 Orchard Close"],
    shares: "note",
  },
  {
    slug: "copperfield-co",
    network: "copperfield_co",
    name: "Copperfield & Co",
    homes: ["27 Station Road"],
    shares: "record",
  },
  {
    slug: "dunmore-legal",
    network: "dunmore_legal",
    name: "Dunmore Legal",
    homes: ["8 Church Street"],
    shares: "with permission",
  },
];

export const findConveyancer = (slug: string) => CONVEYANCERS.find((c) => c.slug === slug);

/** The private field that carries one home's record between websites, outside the model's text. */
export const recordKey = (home: string) => `record_${home.toLowerCase().replaceAll(" ", "_")}`;

/** Where a conveyancer's own site answers. On this computer, tests/local-sites.mjs serves them. */
export const siteAddress = (conveyancer: Conveyancer) =>
  process.env.VERCEL
    ? `https://whose-move-${conveyancer.slug}.vercel.app`
    : `http://localhost:${4101 + CONVEYANCERS.indexOf(conveyancer)}`;
