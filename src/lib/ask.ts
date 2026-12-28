import { conveyancerFor, MY_HOME, questionFor, type Records, type ReadRecord, walk } from "./chain";

export type Consent = { conveyancer: string; request: string };
export type Provider = { name: string; keyUrl: string; router: string; model: string; accessNote: string };
export type Setup = { key: string; router: string; model: string; name?: string };
export type Answer = { records: Records; asked: string[]; declined: string | null; unreachable: boolean; text: string };

type Turn = { text: string; slyData?: Record<string, ReadRecord> };
type TraceEvent = { phase: string; kind: string; status?: string };
type Engine = {
  onConsent: (info: { peerLabel: string; requestText: string }) => Promise<"allow" | "decline">;
  runTurn: (question: string) => Promise<Turn>;
};
type Runtime = {
  Engine: new (options: object) => Engine;
  TraceBus: new () => { events: TraceEvent[] };
};
type Keys = {
  loadTabByokSetup: () => Setup;
  upsertByokProfile: (setup: Setup) => { profile: Setup | null };
  saveTabByokSetup: (setup: Setup | null) => void;
};
type Connect = { OpenRouterConnect: { connect: (label: string, report: (text: string) => void) => Promise<void>; finish: () => Promise<{ status: string } | null> } };

/** The challenge's runtime is served as published, outside the app's own bundle. */
const load = <T,>(file: string): Promise<T> => import(/* turbopackIgnore: true */ /* webpackIgnore: true */ `/runtime/${file}`);

/** The steps that reach another website. */
const REMOTE = new Set(["remote_fetch", "remote_call"]);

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

/**
 * Asks the visitor's assistant, which asks the conveyancers' own sites. What comes back are
 * the conveyancers' records. If the assistant stops early, code asks for the missing home.
 */
export async function ask(
  question: string,
  reachable: string[],
  onConsent: (consent: Consent) => Promise<boolean>,
): Promise<Answer> {
  const [{ Engine, TraceBus }, setup] = await Promise.all([load<Runtime>("index.js"), savedSetup()]);
  const records: Records = {};
  const asked: string[] = [];
  let declined: string | null = null;
  let unreachable = false;
  let failure: unknown = null;
  const approved = new Set<string>();

  const run = async (message: string) => {
    const trace = new TraceBus();
    // A clean start each time, so an earlier answer can't colour this one.
    const engine = new Engine({ originUrl: location.origin, trace, byokKey: setup.key, routerOverride: setup.router, modelOverride: setup.model });
    engine.onConsent = async ({ peerLabel, requestText }) => {
      // A second try may repeat the very same request without a second approval. Any other wording asks again.
      const same = `${peerLabel}: ${requestText}`;
      const yes = !declined && (approved.has(same) || (await onConsent({ conveyancer: peerLabel, request: requestText })));
      if (yes) {
        approved.add(same);
        asked.push(peerLabel);
      }
      else declined = peerLabel;
      return yes ? "allow" : "decline";
    };
    let turn: Turn;
    try {
      turn = await engine.runTurn(message);
      failure = null;
    } catch (error) {
      // A wrong key or a used-up allowance won't fix itself. A garbled reply might, so try once more.
      if (/HTTP 4\d\d|key/i.test(String(error))) throw error;
      failure = error;
      return "";
    } finally {
      unreachable ||= trace.events.some((event) => REMOTE.has(event.kind) && event.status === "error");
    }
    for (const record of Object.values(turn.slyData ?? {})) records[record.home] = record;
    return turn.text;
  };

  const text = await run(question);
  const aboutTheChain = asked.length > 0 || Boolean(failure) || /whose move/i.test(question);
  for (let tries = 0; aboutTheChain && !declined && tries < 2; tries++) {
    const { state, home } = walk(records, MY_HOME.home);
    const conveyancer = conveyancerFor(home);
    if (state !== "unread" || !conveyancer || !reachable.includes(conveyancer)) break;
    await run(`Skip step 1. Ask ${conveyancer}: "${questionFor(home)}"`);
  }
  if (failure && !Object.keys(records).length) throw failure;
  return { records, asked, declined, unreachable, text };
}
