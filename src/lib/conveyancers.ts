/** The sample conveyancers. Each one's site is served at its own web address (see next.config.ts). */
export type Conveyancer = {
  slug: string;
  /** The agent network's name, as other websites call it. */
  network: string;
  name: string;
  homes: string[];
};

export const CONVEYANCERS: Conveyancer[] = [
  {
    slug: "alder-finch",
    network: "alder_finch",
    name: "Alder & Finch",
    homes: ["14 Mill Lane", "52 Harbour View"],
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
