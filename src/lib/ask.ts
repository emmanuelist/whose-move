import { CHAIN, conveyancerFor, fromNote, isTheirs, MY_HOME, permissionRequest, questionFor, type ReadRecord, type Records, unreadHomes, type Walk, walk } from "./chain";
import { chainScript, type Request, type Step } from "./chain-script";
import { CONVEYANCERS } from "./conveyancers";
import { handleFreeLimits } from "./free-limits";
import { filesFor, onceEach } from "./own-files";
import type { TypedNote } from "./record-type";

export type Consent = { conveyancer: string; request: string };
export type Provider = { name: string; keyUrl: string; router: string; model: string; accessNote: string };
export type Setup = { key: string; router: string; model: string; name?: string };
export type Seen = { records: Records; route: Walk; asked: string[]; declined: string | null; failed: string[] };
export type Hooks = {
  /** Shows the exact words before they are sent. Nothing goes to a conveyancer without a yes. */
  onConsent: (consent: Consent) => Promise<boolean>;
  onAsking: (conveyancer: string, home: string) => void;
  onReading: (conveyancer: string) => void;
  /** Another site's own window must be opened by the visitor's own click. */
  onWindow: (conveyancer: string, url: string, signal?: AbortSignal) => Promise<Window>;
  onChange: (seen: Seen) => void;
};

type Reading = { waiting_on: string; own_side_done: boolean };
type Private = Record<string, unknown>;
type Turn = { text: string; slyData?: Private };
type Message = { role: string; name?: string; content?: string | null };
type Model = { chat: (request: { messages: Message[] }) => Promise<{ content: string; toolCalls: unknown[] }> };
type Context = { isTop: boolean; llm: Model };
type Runner = (context: Context, ...rest: unknown[]) => Promise<unknown>;
type Engine = {
  agentRunner: Runner;
  onConsent: (info: { peerLabel: string; requestText: string }) => Promise<"allow" | "decline">;
  runTurn: (question: string, options?: { slyData?: Private }) => Promise<Turn>;
};
type Runtime = {
  Engine: new (options: object) => Engine;
  TraceBus: new () => object;
};
type Windows = { setActionWindowPrompt: (prompt: (info: { url: string; signal?: AbortSignal }) => Promise<Window>) => void };
type Keys = {
  loadTabByokSetup: () => Setup;
  upsertByokProfile: (setup: Setup) => { profile: Setup | null };
  saveTabByokSetup: (setup: Setup | null) => void;
};
type Connect = { OpenRouterConnect: { connect: (label: string, report: (text: string) => void) => Promise<void>; finish: () => Promise<{ status: string } | null> } };

/** The challenge's runtime is served as published, outside the app's own bundle. */
const load = <T,>(file: string, folder = "/runtime/"): Promise<T> => import(/* turbopackIgnore: true */ /* webpackIgnore: true */ folder + file);

let ready: Promise<void> | undefined;
/**
 * Loads the assistant and this site's own files while the visitor reads the first screen.
 * No conveyancer's site is contacted: that waits for the visitor's yes.
 */
export const getReady = () =>
  (ready ??= (async () => {
    window.fetch = onceEach(window.fetch.bind(window), location.origin);
    handleFreeLimits();
    const list = fetch("/agent-manifest.json").then((reply) => reply.json() as Promise<{ networks: { hocon: string }[] }>);
    const files = list.then(({ networks }) => Promise.all([...filesFor(networks), ...filesFor([{ hocon: "./reader/note_reader.network.json" }])].map((file) => fetch(file))));
    await Promise.allSettled([load("index.js"), load("runner.js"), load("action-transport.js"), files]);
  })());

type Scripted = { SCRIPTED_MODEL: string; playModel: (script: (request: Request) => Step) => void };
/** For a visitor without a key: a script plays the AI, and everything else runs as usual. Nothing is saved. */
async function scriptedSetup(): Promise<Setup> {
  const { SCRIPTED_MODEL, playModel } = await load<Scripted>("scripted-model.js", "/");
  playModel(chainScript);
  return { key: "script", router: SCRIPTED_MODEL, model: "script" };
}

/** The key stays in this browser. It goes only to the AI provider, never to our server. */
export const savedSetup = async () => (await load<Keys>("byok.js")).loadTabByokSetup();

export async function saveSetup(setup: Setup) {
  const keys = await load<Keys>("byok.js");
  keys.saveTabByokSetup(keys.upsertByokProfile(setup).profile);
}

export async function providers(): Promise<Provider[]> {
  const { API_KEY_PROVIDERS } = await load<{ API_KEY_PROVIDERS: Provider[] }>("ui.js");
  // Free ones first: nobody should have to pay to try this.
  return [...API_KEY_PROVIDERS].sort((a, b) => Number(b.accessNote === "Free tier") - Number(a.accessNote === "Free tier"));
}

export const connectOpenRouter = async (report: (text: string) => void) =>
  (await load<Connect>("openrouter-connect.js")).OpenRouterConnect.connect("Whose Move", report);

export const finishConnecting = async () => (await load<Connect>("openrouter-connect.js")).OpenRouterConnect.finish();

/** Picks which copy of the sample this visitor sees. It lasts as long as this tab. */
export function visitId() {
  const saved = sessionStorage.getItem("whose-move-visit");
  if (saved) return saved;
  const fresh = crypto.randomUUID();
  sessionStorage.setItem("whose-move-visit", fresh);
  return fresh;
}
export const startAfresh = () => sessionStorage.removeItem("whose-move-visit");

const sameWords = (a: string, b: string) => a.trim().replace(/\s+/g, " ") === b.trim().replace(/\s+/g, " ");
/**
 * This site's own assistants are finished once a conveyancer has answered or a reading was
 * accepted, so the model isn't called again just to say so. That saves a visitor's free
 * allowance. Free models sometimes reply without doing the job. One that has a job to do is
 * asked again, up to twice. The conveyancers' assistants run exactly as they publish them.
 */
const seeItDone = (runner: Runner, hasJob: boolean): Runner => (context, ...rest) => {
  if (!context.isTop) return runner(context, ...rest);
  const chat: Model["chat"] = async (request) => {
    const last = request.messages.at(-1);
    const unfinished = /"ok":\s*false|^The user declined/.test(last?.content ?? "");
    const done = last?.role === "tool" && last.name !== "website_get_my_move" && !unfinished;
    if (done) return { content: "I have asked. The answer is on your street.", toolCalls: [] };
    let reply = await context.llm.chat(request);
    for (let again = 0; again < 2 && hasJob && last?.role === "user" && !reply.toolCalls.length; again++) reply = await context.llm.chat(request);
    return reply;
  };
  return runner({ ...context, llm: { chat } }, ...rest);
};

/** A wrong key or a used-up allowance won't fix itself. A garbled reply might. */
const isFinal = (error: unknown) => /HTTP 4\d\d|(API|provider) key/i.test(String(error));

/**
 * One question, followed from website to website. Models carry the questions and answers; code
 * decides who is asked next, and every fact kept here is a conveyancer's own record.
 */
export class Journey {
  private records: Records = {};
  private asked: string[] = [];
  private declined: string | null = null;
  private failed: string[] = [];
  private approved = new Set<string>();
  private hooks: Hooks;
  private setup: () => Promise<Setup>;

  /** With `scripted`, a script plays the AI for the whole journey, whatever key is saved. */
  constructor(hooks: Hooks, scripted: boolean) {
    this.hooks = hooks;
    this.setup = scripted ? scriptedSetup : savedSetup;
  }

  get seen(): Seen {
    return { records: { ...this.records }, route: walk(this.records, MY_HOME.home), asked: [...this.asked], declined: this.declined, failed: [...this.failed] };
  }

  /** Puts the visitor's own question to their assistant. If it asked nobody, its reply comes back as text. */
  async start(question: string): Promise<{ text: string | null }> {
    let broken = false;
    let text = "";
    let aboutTheChain = /whose move/i.test(question);
    try {
      const turn = await this.run("", question, async (conveyancer, request) => {
        aboutTheChain = true;
        // A request that doesn't name the visitor's home can't be answered, so it isn't worth a card.
        return request.includes(MY_HOME.home) && conveyancer === MY_HOME.conveyancer && this.consent({ conveyancer, request });
      });
      text = turn.text;
      aboutTheChain ||= /on your street/i.test(text); // it says it asked, so make sure someone does
      this.keep(turn.slyData, MY_HOME.conveyancer);
    } catch (error) {
      if (isFinal(error)) throw error;
      broken = true;
    }
    if (!aboutTheChain && !broken) return { text };
    await this.follow();
    return { text: null };
  }

  /** Goes from record to record until the chain ends, someone must decide, or nothing more comes back. */
  async follow() {
    const tried = new Set<string>();
    while (!this.declined) {
      const { state, home } = walk(this.records, MY_HOME.home);
      const next = state === "complete" ? CHAIN.find((link) => !this.records[link.home])?.home : home;
      if (!next || tried.has(`${state} ${next}`) || state === "locked" || state === "loop") return;
      tried.add(`${state} ${next}`);
      if (state === "note") await this.readNote(this.records[next] as TypedNote & { read_at: string });
      else await this.askAbout(next);
    }
  }

  /** Reads homes again, in the words the visitor already approved. */
  async check(homes: string[]) {
    this.declined = null;
    for (const home of homes) await this.askAbout(home, [home]);
    await this.follow();
  }

  /** Asks a conveyancer to ask its client. The conveyancer's own server keeps the answer. */
  async askClient(home: string) {
    const conveyancer = conveyancerFor(home)!;
    const request = permissionRequest(home);
    this.approved.add(`${conveyancer}: ${request}`); // the button showed these words
    this.hooks.onAsking(conveyancer, home);
    const before = this.records[home];
    let reached = false;
    const onWindow = (url: string, signal?: AbortSignal) => {
      reached = true;
      return this.hooks.onWindow(conveyancer, url, signal);
    };
    // An assistant may reply without passing the request on. Until the client's page has been offered, try again.
    for (let tries = 0; tries < 3 && !reached && this.records[home] === before; tries++) {
      try {
        // Words the visitor didn't approve are never sent. Only if the assistant keeps changing them is there a new card.
        const allow = async (who: string, words: string) =>
          ((who === conveyancer && sameWords(words, request)) || tries === 2) && this.consent({ conveyancer: who, request: words });
        const turn = await this.run(`${this.pathTo(conveyancer)}/client`, request, allow, { visit: visitId() }, 1, onWindow);
        this.keep(turn.slyData, conveyancer);
      } catch (error) {
        if (isFinal(error) || (tries === 2 && !reached)) throw error;
      }
    }
    // If the window was closed early, the conveyancer's own record still says where things stand.
    if (this.records[home] === before) {
      this.approved.add(`${conveyancer}: ${questionFor(home)}`);
      await this.askAbout(home, [home]);
    }
    await this.follow();
  }

  private async consent(consent: Consent) {
    const words = `${consent.conveyancer}: ${consent.request.trim()}`;
    const yes = this.approved.has(words) || (await this.hooks.onConsent(consent));
    if (yes) {
      this.approved.add(words);
      if (!this.asked.includes(consent.conveyancer)) this.asked.push(consent.conveyancer);
      this.hooks.onAsking(consent.conveyancer, CHAIN.find((link) => consent.request.includes(link.home))?.home ?? "");
    } else this.declined = consent.conveyancer;
    return yes;
  }

  /** The visitor sees the question at once, while the assistant that will carry it gets ready. */
  private async askAbout(home: string, homes = unreadHomes(this.records, conveyancerFor(home) ?? "")) {
    const conveyancer = conveyancerFor(home);
    if (!conveyancer) return;
    const request = questionFor(...homes);
    const before = this.records[home];
    const decision = this.consent({ conveyancer, request });
    const carry = (last: boolean) =>
      this.run(this.pathTo(conveyancer), request, async (who, words) => {
        // The card on screen is answered first. Other words are dropped and tried again, then need a card of their own.
        const yes = await decision;
        if (who === conveyancer && sameWords(words, request)) return yes;
        return yes && last && this.consent({ conveyancer: who, request: words });
      }, { visit: visitId() }).then(
        (turn) => ({ turn, error: null }),
        (error: unknown) => ({ turn: null, error }),
      );
    let carried = carry(false);
    if (!(await decision)) return;
    // A conveyancer's assistant may also reply without looking at its record, so there are three tries.
    for (let tries = 0; tries < 3 && !this.declined; tries++) {
      const { turn, error } = await carried;
      if (isFinal(error)) throw error;
      this.keep(turn?.slyData, conveyancer);
      if (this.records[home] !== before) break;
      if (tries && error) throw error; // the assistant never got through, so don't say anyone was asked
      if (tries < 2) carried = carry(tries === 1);
    }
    this.failed = this.failed.filter((h) => h !== home);
    if (this.records[home] === before && !this.declined) this.failed.push(home);
    this.hooks.onChange(this.seen);
  }

  private async readNote(note: TypedNote & { read_at: string }) {
    this.hooks.onReading(note.conveyancer);
    for (let tries = 0; tries < 2; tries++) {
      try {
        const { slyData } = await this.run("/reader", `The note: ${note.typed_note}`, async () => false, { note: note.typed_note });
        const record = slyData?.reading ? fromNote(note, slyData.reading as Reading) : null;
        if (!record) continue;
        this.records[note.home] = record;
        return this.hooks.onChange(this.seen);
      } catch (error) {
        if (isFinal(error) || tries) throw error;
      }
    }
  }

  private pathTo = (conveyancer: string) => `/ask/${CONVEYANCERS.find((c) => c.name === conveyancer)?.slug}`;

  /** Keeps a conveyancer's records about its own homes, and nothing else it may send. */
  private keep(slyData: Private | undefined, conveyancer: string) {
    for (const value of Object.values(slyData ?? {})) {
      const record = value as ReadRecord;
      if (record?.home && isTheirs(record, conveyancer)) this.records[record.home] = record;
    }
    this.hooks.onChange(this.seen);
  }

  /** One message to one of this site's assistants, with a clean start so an earlier answer can't colour it. */
  private async run(path: string, message: string, allow: (conveyancer: string, request: string) => Promise<boolean>, slyData?: Private, tries = 2, onWindow?: (url: string, signal?: AbortSignal) => Promise<Window>): Promise<Turn> {
    getReady();
    const [{ Engine, TraceBus }, { runAgentManual }, { setActionWindowPrompt }, setup] = await Promise.all([load<Runtime>("index.js"), load<{ runAgentManual: Runner }>("runner.js"), load<Windows>("action-transport.js"), this.setup()]);
    // No other site may open a window unless the visitor has just asked for that.
    setActionWindowPrompt(({ url, signal }) => (onWindow ? onWindow(url, signal) : Promise.reject(new Error("No window is needed for this."))));
    for (let left = tries; ; ) {
      const engine = new Engine({ originUrl: location.origin + path, trace: new TraceBus(), byokKey: setup.key, routerOverride: setup.router, modelOverride: setup.model });
      engine.agentRunner = seeItDone(runAgentManual, path !== ""); // the first assistant may turn a question down
      engine.onConsent = async ({ peerLabel, requestText }) => (!this.declined && (await allow(peerLabel, requestText)) ? "allow" : "decline");
      try {
        return await engine.runTurn(message, { slyData });
      } catch (error) {
        if (isFinal(error) || --left < 1) throw error;
      }
    }
  }
}
