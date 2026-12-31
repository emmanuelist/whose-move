"use client";

import { useEffect, useRef, useState } from "react";
import { type Consent, finishConnecting, getReady, Journey, savedSetup, type Seen, startAfresh, visitId } from "@/lib/ask";
import { dayUsedUp, WAITING } from "@/lib/free-limits";
import { CHAIN, conveyancerFor, isDoneItself, MY_HOME, permissionRequest } from "@/lib/chain";
import { isLinkRecord, isLocked, longDate, tied, whole } from "@/lib/record-type";
import { KeyForm } from "./key-form";
import { clock, StreetRow } from "./street-row";

const QUESTION = "Whose move is it?";

const NUMBERS = ["None", "One", "Two", "Three", "Four"];
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

type View =
  | { name: "start"; note?: string }
  /** `after` is what to do once a key is saved, and `back` is where Back goes. */
  | { name: "key"; after?: () => void; back?: View }
  | { name: "working"; who?: string; home?: string; reading?: boolean }
  | { name: "consent"; answered: number; consent: Consent; reply: (yes: boolean) => void }
  | { name: "window"; who: string; blocked?: boolean; open: () => void; cancel: () => void }
  | { name: "answering"; who: string }
  | { name: "declined"; who: string }
  | { name: "reply"; text: string }
  | { name: "result"; draft?: boolean }
  | { name: "problem"; h: string; text: string; needsKey: boolean; retry: () => void };

export function Street({ clientPage }: { clientPage: string }) {
  const [view, setView] = useState<View>({ name: "start" });
  const [seen, setSeen] = useState<Seen | null>(null);
  const [waiting, setWaiting] = useState(false);
  /** A script is playing the AI, because the visitor has no key. The page says so throughout. */
  const [scripted, setScripted] = useState(false);
  const journey = useRef<Journey | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const show = (next: View) => {
    moved.current = true;
    setView(next);
  };

  // Each new moment starts at its headline, for keyboards, screen readers and small screens.
  useEffect(() => {
    if (moved.current) title.current?.focus();
  }, [view]);

  // The AI provider's limit for this minute is reached, or has passed.
  useEffect(() => {
    const listen = (event: Event) => setWaiting((event as CustomEvent<boolean>).detail);
    addEventListener(WAITING, listen);
    return () => removeEventListener(WAITING, listen);
  }, []);

  // Coming back from OpenRouter's sign-in page.
  useEffect(() => {
    getReady();
    finishConnecting().then(
      (result) => result && setView({ name: "start", note: result.status === "connected" ? "OpenRouter is connected. You can ask now." : "The OpenRouter sign-in didn’t finish. You can try again, or paste a key." }),
      () => {},
    );
  }, []);

  /** Runs one part of the journey, then shows where it ended. */
  const go = async (part: (journey: Journey) => Promise<string | null | void>, retry: () => void, byScript = scripted) => {
    const now = (journey.current ??= new Journey({
      onChange: setSeen,
      onAsking: (who, home) => show({ name: "working", who, home }),
      onReading: (who) => show({ name: "working", who, home: CHAIN.find((link) => link.conveyancer === who)?.home, reading: true }),
      onConsent: (consent) =>
        new Promise((reply) => {
          const { records } = journey.current!.seen;
          show({ name: "consent", answered: new Set(Object.values(records).map((r) => r.conveyancer)).size, consent, reply });
        }),
      onWindow: (who, url, signal) =>
        new Promise((resolve, reject) => {
          const cancel = () => reject(new Error("The window wasn’t opened."));
          signal?.addEventListener("abort", cancel, { once: true });
          const open = () => {
            const opened = window.open(url, "_blank", "popup,width=560,height=760");
            if (!opened) return show({ name: "window", who, blocked: true, open, cancel });
            show({ name: "answering", who });
            resolve(opened);
          };
          show({ name: "window", who, open, cancel });
        }),
    }, byScript));
    try {
      const text = await part(now);
      const { seen } = now;
      if (text) return show({ name: "reply", text });
      setSeen(seen);
      show(!seen.asked.length && seen.declined ? { name: "declined", who: seen.declined } : { name: "result" });
    } catch (error) {
      const { status } = Object(error) as { status?: number };
      const usedUp = dayUsedUp(error);
      const kept = Object.keys(now.seen.records).length ? " What we’ve found so far is kept." : "";
      if (usedUp) return show({ name: "problem", h: "Today’s AI allowance is used up.", text: usedUp + kept, needsKey: true, retry });
      if (status === 401) return show({ name: "problem", h: "That AI key didn’t work.", text: `Your AI provider didn’t accept it. Check you copied all of it, or use a new one.${kept}`, needsKey: true, retry });
      const text = error instanceof Error ? error.message : String(error);
      show({ name: "problem", h: "Your assistant couldn’t finish.", text: text.replace(/ in ⚙ AI model settings/, ""), needsKey: status === 403, retry });
    }
  };

  const start = async (question: string, byScript = false) => {
    if (!question.trim()) return;
    if (!byScript && !(await savedSetup()).key) return show({ name: "key", after: () => start(question) });
    journey.current = null;
    setScripted(byScript);
    setSeen(null);
    show({ name: "working" });
    await go(async (now) => (await now.start(question)).text, () => {
      // Carry on from the step that failed, rather than asking everyone again.
      const seen = journey.current?.seen;
      return seen?.route.path.length ? check([seen.route.home]) : start(question, byScript);
    }, byScript);
  };
  // The script knows one question, so it always asks that one.
  const tryWithoutKey = () => start(QUESTION, true);
  const askClient = (home: string) => go((now) => now.askClient(home), () => askClient(home));
  const check = (homes: string[]) => go((now) => now.check(homes), () => check(homes));

  const { h, sheet } = moment();

  function moment(): { h: string; sheet: React.ReactNode } {
    const again = <Ask key="again" again onAsk={start} onKey={() => show({ name: "key" })} onTry={tryWithoutKey} />;
    switch (view.name) {
      case "start":
        return {
          h: "Everyone in your house chain says they’re waiting on someone else.",
          sheet: (
            <>
              <p className="lead">Whose Move finds what they’re all waiting for. We’ll ask each conveyancer’s own website, and you approve each one.</p>
              {view.note && <p className="src" role="status">{view.note}</p>}
              <Ask onAsk={start} onKey={() => show({ name: "key" })} onTry={tryWithoutKey} />
            </>
          ),
        };
      case "key":
        return {
          h: view.back ? "Connect an AI model." : "Your assistant needs an AI model.",
          sheet: (
            <>
              {/* Someone partway through with their own key keeps what they have found. */}
              {!view.back && (
                <div className="nokey">
                  <p className="lead">No key? A script can play the AI’s part. The five websites, their records and the permission step work exactly the same.</p>
                  <div className="acts"><button type="button" className="go" onClick={tryWithoutKey}>Try it without a key</button></div>
                </div>
              )}
              <p className="lead">{view.back ? "Your assistant runs" : "Or connect your own. It runs"} in this browser, on a model you choose. A free one works.</p>
              <p className="src">Your key stays in this browser and goes only to that provider. If a free OpenRouter model is busy, another free one answers.</p>
              <KeyForm
                quiet={!view.back}
                onSaved={() => (view.after ? view.after() : show({ name: "start", note: "Your key is saved in this browser. You can ask now." }))}
                onBack={() => show(view.back ?? (seen ? { name: "result" } : { name: "start" }))}
              />
            </>
          ),
        };
      case "working":
        return {
          h: view.reading ? `Reading ${whole(view.who ?? "")}’s note…` : view.who ? `Asking ${whole(view.who)}…` : "Working out who to ask…",
          sheet: <p className="lead" role="status">{waiting ? "Your AI provider allows a set number of requests a minute, and you’ve reached it. Your assistant will carry on by itself, usually within a minute." : view.reading && scripted ? "They typed a sentence instead of filling in a record. The script picks out what it means, and we check that against their own words." : view.reading ? "They typed a sentence instead of filling in a record. Your assistant is working out what it means." : view.who ? "Their website’s assistant is reading its own record. This can take a few seconds." : "Your assistant is checking who acts for your home."}</p>,
        };
      case "consent":
        return {
          h: view.answered
            ? `${NUMBERS[view.answered]} ${view.answered === 1 ? "has" : "have"} answered. Next, ${whole(view.consent.conveyancer)}.`
            : `First, ${whole(view.consent.conveyancer)}.`,
          sheet: (
            <>
              <p className="lead">Ask {view.consent.conveyancer}’s website this?</p>
              <p className="draft">{view.consent.request}</p>
              <p className="src">Nothing else about you is sent.</p>
              <div className="acts">
                <button type="button" className="go" onClick={() => view.reply(true)}>Yes, ask them</button>
                <button type="button" className="no" onClick={() => view.reply(false)}>Not now</button>
              </div>
            </>
          ),
        };
      case "window":
        return {
          h: `${whole(view.who)} will ask its client.`,
          sheet: (
            <>
              <p className="lead">The client answers on {view.who}’s own website, not here. In this sample, you answer for them.</p>
              {view.blocked && <p className="warn" role="alert">Your browser blocked the window. Allow pop-ups for this page, then try again.</p>}
              <div className="acts">
                <button type="button" className="go" onClick={view.open}>Open the client’s page</button>
                <button type="button" className="no" onClick={view.cancel}>Not now</button>
              </div>
            </>
          ),
        };
      case "answering":
        return {
          h: "Waiting for the client’s answer.",
          sheet: <p className="lead">{view.who}’s page is open in another window. Answer there, and this page will catch up. You can also close it without answering.</p>,
        };
      case "declined":
        return { h: `We haven’t asked ${whole(view.who)}.`, sheet: <><p className="lead">You said not now, so nothing was sent.</p>{again}</> };
      case "reply":
        return {
          h: "We can only find what your chain is waiting for.",
          sheet: <><p className="lead">{view.text}</p><p className="src">Your assistant’s words, not a conveyancer’s record.</p>{again}</>,
        };
      case "problem":
        return {
          h: view.h,
          sheet: (
            <>
              <p className="lead">{view.text}</p>
              <div className="acts">
                {/* Only a new key helps with some problems, so then it comes first. */}
                {!scripted && <button type="button" className={view.needsKey ? "go" : "no"} onClick={() => show({ name: "key", after: view.retry, back: view })}>Change AI key</button>}
                <button type="button" className={view.needsKey ? "no" : "go"} onClick={view.retry}>Try again</button>
              </div>
            </>
          ),
        };
      case "result":
        return result(view.draft, again);
    }
  }

  /** The end of a run without a key says what was scripted, and offers the real thing. */
  function withRealModel() {
    if (!scripted) return null;
    return (
      <div className="nokey end">
        <p className="src">A script played the AI in this run. The websites, their records and the permission step work the same with a real one.</p>
        <button type="button" className="link" onClick={() => show({ name: "key", after: () => start(QUESTION), back: view })}>Run it with a real AI model</button>
      </div>
    );
  }

  function result(draft: boolean | undefined, again: React.ReactNode): { h: string; sheet: React.ReactNode } {
    if (!seen) return { h: "", sheet: null };
    const { route, records, declined } = seen;
    const here = records[route.home];
    const who = conveyancerFor(route.home) ?? "";
    const sourceOf = (home: string) => `${records[home].conveyancer}’s record, today ${clock(records[home].read_at)}`;
    const back = <button type="button" className="no" onClick={() => show({ name: "result" })}>Back</button>;
    const drafted = (label: string) => <button type="button" className="go" onClick={() => show({ name: "result", draft: true })}>{label}</button>;
    const client = (label: string) => (
      <p className="src">
        Sample: <a href={`${clientPage}#${visitId()}`} target="_blank" rel="noreferrer">{label}</a>
      </p>
    );
    const message = (h: string, text: string) => ({
      h,
      sheet: (
        <>
          <p className="lead">A message for your own conveyancer. You send it, not us.</p>
          <p className="draft">{tied(text)}</p>
          <div className="acts"><Copy text={text} />{back}</div>
        </>
      ),
    });

    if (route.state === "locked" && here && isLocked(here)) {
      const source = <p className="src">{sourceOf(route.home)}</p>;
      if (here.permission === "refused") {
        const h = `${whole(route.home)} is keeping this private.`;
        if (draft) return message(h, `Hello, ${who} can’t share where ${route.home} has got to, and I respect that. Could you ask them directly whether there’s anything we can do from our side? Thank you.`);
        return {
          h,
          sheet: (
            <>
              <p className="lead">That’s their choice, and we won’t ask again. Your own conveyancer may still be able to help.</p>
              {source}
              <div className="acts">{drafted("Draft a note")}<button type="button" className="no" onClick={() => check([route.home])}>Check again</button></div>
              {client("change the client’s answer")}
            </>
          ),
        };
      }
      const asked = here.permission === "asked";
      return {
        h: asked ? "Permission asked for." : `${whole(route.home)} needs its client’s permission.`,
        sheet: (
          <>
            <p className="lead">
              {asked ? `${who} has asked its client, who hasn’t answered yet. There’s nothing you need to do.` : `${who} is right to check first. Their client can say yes or no.`}
            </p>
            {!asked && <p className="draft">{permissionRequest(route.home)}</p>}
            {source}
            <div className="acts">
              {asked ? (
                <button type="button" className="go" onClick={() => check([route.home])}>Check for an answer</button>
              ) : (
                <button type="button" className="go" onClick={() => askClient(route.home)}>Ask for permission</button>
              )}
            </div>
            {asked && client("answer as the client")}
          </>
        ),
      };
    }

    if (route.state === "note" && here && "typed_note" in here) {
      const h = `We can’t be sure what ${whole(who)} means.`;
      if (draft) return message(h, `Hello, ${who}’s note about ${route.home} says: “${here.typed_note}” Could you ask them what they’re waiting for, and let me know? Thank you.`);
      return {
        h,
        sheet: (
          <>
            <p className="lead">They typed this, and your assistant couldn’t read it reliably. We’re not guessing.</p>
            <p className="draft">{tied(here.typed_note ?? "")}</p>
            <p className="src">{sourceOf(route.home)}</p>
            <div className="acts">{drafted("Draft a message")}<button type="button" className="no" onClick={() => check([route.home])}>Check again</button></div>
          </>
        ),
      };
    }

    if (route.state === "complete") {
      const [first, ...rest] = route.blockers;
      const everyone = CHAIN.every(({ home }) => records[home]);
      const homes = route.blockers.map((b) => b.home);
      if (!first) {
        return {
          h: everyone ? "Everyone’s ready to exchange." : "Everyone we asked is ready to exchange.",
          sheet: (
            <>
              <p className="lead">Nothing is outstanding in the records we read. Next, your conveyancer agrees the date with the others.</p>
              <p className="src">{everyone ? "From all four conveyancers’ records, read today." : sourceOf(route.home)}</p>
              <div className="acts">
                <button type="button" className="no" onClick={() => { startAfresh(); setSeen(null); show({ name: "start", note: "The sample is back to how it began." }); }}>Start the sample again</button>
              </div>
              {withRealModel()}
            </>
          ),
        };
      }
      const h = rest.length ? "Two homes have something to finish." : `It’s ${whole(first.home)}’s move.`;
      const others = CHAIN.filter(({ home }) => !homes.includes(home));
      const ready = others.every(({ home }) => isDoneItself(records[home]));
      if (draft) {
        const rest = ready ? `, and that the other ${NUMBERS[others.length].toLowerCase()} homes are ready to exchange once it’s in` : "";
        return message(h, `Hello, I understand this is outstanding for ${first.home}: ${first.item.toLowerCase()}, since ${longDate(first.since)}${rest}. Could you ask ${conveyancerFor(first.home)} when they expect it? Thank you.`);
      }
      const record = records[first.home];
      const shared = isLinkRecord(record) && record.permission === "granted";
      return {
        h,
        sheet: (
          <>
            {route.blockers.map((b) => (
              <div key={b.home + b.item}>
                <p className="fact">{rest.length ? `${b.home}: ${b.item}` : b.item}</p>
                <p className="lead">Since {longDate(b.since)}.{ready && !rest.length && ` The other ${NUMBERS[others.length].toLowerCase()} are ready once it’s in.`}</p>
              </div>
            ))}
            <p className="src">{sourceOf(first.home)}.{shared && " Shared with their client’s permission."}</p>
            <div className="acts">{drafted("Draft a reminder")}<button type="button" className="no" onClick={() => check(homes)}>Check again</button></div>
            {shared && client("return the contract as the client")}
            {withRealModel()}
          </>
        ),
      };
    }

    const last = records[route.path.at(-1) ?? ""];
    const wait = last && isLinkRecord(last) ? last.waiting_for : null;
    if (!last || !wait) {
      return {
        h: `No record came back from ${whole(who || "them")}.`,
        sheet: <><p className="lead">We asked about {route.home}, but got nothing we can rely on, so we’re not showing a status for it.</p>{again}</>,
      };
    }
    const h = `${last.home === MY_HOME.home ? "Your home" : whole(last.home)} is waiting for ${whole(wait.from_home)}.`;
    if (draft) return message(h, `Hello, ${last.conveyancer} says ${last.home} is waiting for ${wait.item}${wait.since ? `, since ${longDate(wait.since)}` : ""}. Could you ask ${wait.from_conveyancer} what they’re waiting for, and let me know? Thank you.`);
    return {
      h,
      sheet: (
        <>
          <p className="fact">{capital(wait.item)}</p>
          <p className="lead">
            {wait.since && `Since ${longDate(wait.since)}. `}
            {route.state === "loop"
              ? "The records point back to a home we’ve already asked, so someone’s record is out of date."
              : declined
                ? `You said not now to ${declined}, so we stopped there.`
                : `We asked ${wait.from_conveyancer}, but no record came back.`}
          </p>
          <p className="src">{sourceOf(last.home)}</p>
          <div className="acts">
            {route.state === "unread" ? (
              <button type="button" className="go" onClick={() => check([route.home])}>Ask {wait.from_conveyancer}</button>
            ) : (
              drafted("Draft a message")
            )}
            {route.state === "unread" && <button type="button" className="no" onClick={() => show({ name: "result", draft: true })}>Draft a message</button>}
          </div>
        </>
      ),
    };
  }

  const found = view.name === "result" && seen?.route.state === "complete" && seen.route.blockers.length > 0;
  return (
    <main
      className="mover"
      data-s={view.name === "start" ? 0 : 1}
      data-found={found ? "" : undefined}
      style={{ "--n": view.name === "start" ? 0 : found ? 0.6 : seen ? 0.35 : 0.15 } as React.CSSProperties}
    >
      <div className="sky" aria-hidden="true">
        <i className="night" />
        <svg className="clouds" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMax slice">
          <path d="M-40 316q140-30 280-16t430 2q-120 30-330 30t-380-2z" />
          <path d="M820 250q160-30 300-14t360-8v26q-200 22-380 14t-280-18z" />
          <path d="M410 392q190-26 350-12t480-10q-150 34-400 34t-430-12z" />
        </svg>
        <i className="town" />
      </div>
      <header>
        <strong className="mark">Whose Move</strong>
        <span className="sample">{scripted ? "Sample homes, scripted AI" : "Sample homes and conveyancers"}</span>
      </header>
      <section className="hero">
        <h1 ref={title} tabIndex={-1}>{h}</h1>
        <section className="sheet" aria-label="Your assistant">{sheet}</section>
      </section>
      <StreetRow seen={seen} asking={view.name === "working" ? view.home : undefined} />
    </main>
  );
}

function Ask({ again, onAsk, onKey, onTry }: { again?: boolean; onAsk: (question: string) => void; onKey: () => void; onTry: () => void }) {
  return (
    <form
      className={again ? "ask again" : "ask"}
      onSubmit={(event) => {
        event.preventDefault();
        onAsk(String(new FormData(event.currentTarget).get("question") ?? ""));
      }}
    >
      <label htmlFor="question">{again ? "Ask again" : "Ask your assistant"}</label>
      <div className="row">
        <input id="question" name="question" defaultValue={QUESTION} maxLength={300} autoComplete="off" data-agent-check="input" />
        <button type="submit" className={again ? "no" : "go"} data-agent-check="send">Ask</button>
      </div>
      <div className="links">
        <button type="button" className="link" onClick={onTry}>Try it without an AI key</button>
        <button type="button" className="link" onClick={onKey}>AI model settings</button>
      </div>
    </form>
  );
}

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState<"" | "copied" | "failed">("");
  return (
    <button
      type="button"
      className="go"
      onClick={() => navigator.clipboard.writeText(text).then(() => setDone("copied"), () => setDone("failed"))}
    >
      <span aria-live="polite">{done === "copied" ? "Copied. Paste it into your email" : done === "failed" ? "Couldn’t copy. Select the text instead" : "Copy the message"}</span>
    </button>
  );
}
