import { StreetFront } from "./home";
import { CHAIN, MY_HOME, type Records, type Walk } from "@/lib/chain";
import { longDate } from "@/lib/record-type";

/** Every state a home can show. The wording is fixed, and each has its own window shape. */
type State = "wait" | "once" | "owes" | "ready" | "new" | "none";
const WORDS: Record<Exclude<State, "owes">, string> = {
  wait: "Waiting on someone else",
  once: "Ready to exchange once this is in",
  ready: "Ready to exchange",
  new: "Not asked yet",
  none: "Asked, but no record came back",
};

const BARS = "M22 6v36M6 24h32";
const PANES: Record<State, React.ReactNode> = {
  wait: <path d={BARS} stroke="#d9cbd0" />,
  once: <><path d="M7 25h14v16H7z" fill="#ffcb62" stroke="none" /><path d={BARS} stroke="#d9cbd0" /></>,
  ready: <><path d="M7 7h30v34H7z" fill="#ffcb62" stroke="none" /><path d={BARS} stroke="#6b3a1a" /></>,
  owes: <><path d="M10 7h26v35H10z" fill="#ffe6a3" stroke="none" /><path d="M10 7l10 5v34l-10-4z" fill="#a33a27" stroke="#ffd9c4" /></>,
  new: null,
  none: <path d="M12 12l20 24M32 12L12 36" stroke="#d9cbd0" />,
};

const Pane = ({ state }: { state: State }) => {
  const empty = state === "new" || state === "none";
  return (
    <svg className="pane" viewBox="0 0 44 50" fill="none" strokeWidth="2.2" aria-hidden="true">
      <rect x="6" y="6" width="32" height="36" fill={empty ? "none" : "#1b1d3c"} stroke="#d9cbd0" strokeDasharray={empty ? "4 3.5" : undefined} />
      {PANES[state]}
      <path d="M3 44h38" stroke="#d9cbd0" />
    </svg>
  );
};

export const clock = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

type Seen = { records: Records; route: Walk; asked: string[] };

/** What one home shows: from its conveyancer's record if we have it, and never from a guess. */
function describe(home: string, conveyancer: string, seen: Seen | null): { state: State; words: string; said: string } {
  if (!seen) return { state: "wait", words: WORDS.wait, said: "What you’ve been told" };
  const record = seen.records[home];
  if (!record) {
    const failed = seen.route.home === home && seen.route.state === "unread" && seen.asked.includes(conveyancer);
    const state = failed ? "none" : "new";
    return { state, words: WORDS[state], said: conveyancer };
  }
  const said = `${conveyancer}’s record, ${clock(record.read_at)}`;
  const [work] = record.our_own_outstanding_work;
  if (work) return { state: "owes", words: `${work.item}, since ${longDate(work.since)}`, said };
  const found = seen.route.state === "complete";
  const state = !found ? "wait" : seen.route.blockers.length ? "once" : "ready";
  return { state, words: WORDS[state], said };
}

/** The five homes in the chain: a drawn street that is also a real list. */
export function StreetRow({ seen, asking }: { seen: Seen | null; asking?: string }) {
  return (
    <ol className="street" aria-label="The five homes in this house chain">
      {CHAIN.map(({ home, conveyancer }) => {
        const { state, words, said } = describe(home, conveyancer, seen);
        return (
          <li key={home} data-st={state} data-lamp={seen?.records[home] || home === asking ? 1 : 0} data-asking={home === asking ? "" : undefined}>
            <StreetFront address={home} />
            <div className="lab">
              <span className="m"><Pane state={state} /></span>
              <b>
                {home}
                {home === MY_HOME.home && <> <span className="you">Your home</span></>}
              </b>
              <span className="st">{words}</span>
              <span className="said">{home === asking ? `Asking ${conveyancer}…` : said}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
