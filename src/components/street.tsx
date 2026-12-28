"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Answer, ask, type Consent, finishConnecting, savedSetup } from "@/lib/ask";
import { CHAIN, conveyancerFor, MY_HOME, type Walk, walk } from "@/lib/chain";
import { longDate } from "@/lib/record-type";
import { KeyForm } from "./key-form";
import { clock, StreetRow } from "./street-row";

const QUESTION = "Whose move is it?";

/** Keeps an address or a name on one line. */
const whole = (name: string) => name.replaceAll(" ", "\u00a0");

type View =
  | { name: "start"; note?: string }
  | { name: "key"; then?: string }
  | { name: "working"; who?: string; home?: string }
  | { name: "consent"; first: boolean; consent: Consent; reply: (yes: boolean) => void }
  | { name: "declined"; who: string }
  | { name: "reply"; text: string }
  | { name: "result"; draft?: boolean }
  | { name: "problem"; text: string; question: string };

export function Street({ reachable }: { reachable: string[] }) {
  const [view, setView] = useState<View>({ name: "start" });
  const [seen, setSeen] = useState<(Answer & { route: Walk }) | null>(null);
  const page = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const show = (next: View) => {
    moved.current = true;
    setView(next);
  };

  // Each new moment starts at its headline, for keyboards, screen readers and small screens.
  useEffect(() => {
    if (moved.current && view.name !== "key") title.current?.focus();
  }, [view]);

  // The sky ends where the pavement starts, however tall the text above is.
  useLayoutEffect(() => {
    const main = page.current;
    const front = main?.querySelector(".front");
    if (!main || !front) return;
    const place = () => {
      const { top, height } = front.getBoundingClientRect();
      main.style.setProperty("--horizon", `${top - main.getBoundingClientRect().top + (height * 260) / 290}px`);
    };
    const watch = new ResizeObserver(place);
    watch.observe(main);
    watch.observe(front.closest("ol")!.previousElementSibling!);
    return () => watch.disconnect();
  }, []);

  // Coming back from OpenRouter's sign-in page.
  useEffect(() => {
    finishConnecting().then(
      (result) => result && setView({ name: "start", note: result.status === "connected" ? "OpenRouter is connected. You can ask now." : "The OpenRouter sign-in didn’t finish. You can try again, or paste a key." }),
      () => {},
    );
  }, []);

  const start = async (question: string) => {
    if (!question.trim()) return;
    try {
      if (!(await savedSetup()).key) return show({ name: "key", then: question });
      show({ name: "working" });
      let first = true;
      const answer = await ask(question, reachable, (consent) =>
        new Promise((resolve) =>
          show({
            name: "consent",
            first,
            consent,
            reply: (yes) => {
              first = false;
              const home = CHAIN.find((link) => consent.request.includes(link.home))?.home;
              show({ name: "working", ...(yes && { who: consent.conveyancer, home }) });
              resolve(yes);
            },
          }),
        ),
      );
      if (answer.asked.length || answer.unreachable) {
        setSeen({ ...answer, route: walk(answer.records, MY_HOME.home) });
        show({ name: "result" });
      } else if (answer.declined) show({ name: "declined", who: answer.declined });
      else show({ name: "reply", text: answer.text });
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      show({ name: "problem", text: text.replace(/ in ⚙ AI model settings/, ""), question });
    }
  };

  const { h, sheet } = moment();

  function moment(): { h: string; sheet: React.ReactNode } {
    const again = <Ask key="again" again onAsk={start} onKey={() => show({ name: "key" })} />;
    switch (view.name) {
      case "start":
        return {
          h: "Everyone in your house chain says they’re waiting on someone else.",
          sheet: (
            <>
              <p className="lead">Whose Move finds what they’re all waiting for. We’ll ask each conveyancer’s own website, and you approve each one.</p>
              {view.note && <p className="src" role="status">{view.note}</p>}
              <Ask onAsk={start} onKey={() => show({ name: "key" })} />
            </>
          ),
        };
      case "key":
        return {
          h: "First, connect an AI model.",
          sheet: (
            <>
              <p className="lead">Your assistant runs in this browser, on a model you choose. A free one works.</p>
              <p className="src">Your key stays in this browser and goes only to that provider.</p>
              <KeyForm
                onSaved={() => (view.then ? start(view.then) : show({ name: "start", note: "Your key is saved in this browser. You can ask now." }))}
                onBack={() => show(seen ? { name: "result" } : { name: "start" })}
              />
            </>
          ),
        };
      case "working":
        return {
          h: view.who ? `Asking ${whole(view.who)}…` : "Working out who to ask…",
          sheet: <p className="lead">{view.who ? "Their website’s assistant is reading its own record. This can take a few seconds." : "Your assistant is checking who acts for your home."}</p>,
        };
      case "consent":
        return {
          h: `${view.first ? "First" : "Next"}, ${whole(view.consent.conveyancer)}.`,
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
      case "declined":
        return { h: `We haven’t asked ${whole(view.who)}.`, sheet: <><p className="lead">You said not now, so nothing was sent.</p>{again}</> };
      case "reply":
        return {
          h: "We can only find what your chain is waiting for.",
          sheet: <><p className="lead">{view.text}</p><p className="src">Your assistant’s words, not a conveyancer’s record.</p>{again}</>,
        };
      case "problem":
        return {
          h: "Your assistant couldn’t finish.",
          sheet: (
            <>
              <p className="lead">{view.text}</p>
              <div className="acts">
                <button type="button" className="go" onClick={() => start(view.question)}>Try again</button>
                <button type="button" className="no" onClick={() => show({ name: "key" })}>Change AI key</button>
              </div>
            </>
          ),
        };
      case "result":
        return result(view.draft, again);
    }
  }

  function result(draft: boolean | undefined, again: React.ReactNode): { h: string; sheet: React.ReactNode } {
    if (!seen) return { h: "", sheet: null };
    const { route, records } = seen;
    const last = records[route.path.at(-1) ?? ""];
    const next = conveyancerFor(route.home);
    if (!last) {
      return {
        h: `No record came back from ${whole(next ?? "them")}.`,
        sheet: <><p className="lead">We asked about {route.home}, but got nothing we can rely on, so we’re not showing a status for it.</p>{again}</>,
      };
    }
    const source = `${last.conveyancer}’s record, today ${clock(last.read_at)}`;
    if (route.state === "complete") {
      const [first, ...rest] = route.blockers;
      if (!first) return { h: "Everyone we asked is ready to exchange.", sheet: <><p className="lead">Next, your conveyancer agrees the date with the others.</p><p className="src">{source}</p>{again}</> };
      return {
        h: rest.length ? "Two homes have something to finish." : `It’s ${whole(first.home)}’s move.`,
        sheet: <>{route.blockers.map((b) => <p key={b.home + b.item} className="fact">{b.home}: {b.item}, since {longDate(b.since)}</p>)}<p className="src">{source}</p>{again}</>,
      };
    }
    const wait = last.waiting_for;
    if (!wait) return { h: "", sheet: null };
    const who = last.home === MY_HOME.home ? "Your home" : last.home;
    const message = `Hello, your record says ${last.home} is waiting for ${wait.item}, since ${longDate(wait.since)}. Could you ask ${wait.from_conveyancer} what they’re waiting for, and let me know? Thank you.`;
    if (draft) {
      return {
        h: `${who === "Your home" ? who : whole(who)} is waiting for ${whole(wait.from_home)}.`,
        sheet: (
          <>
            <p className="lead">A message for your own conveyancer. You send it, not us.</p>
            <p className="draft">{message}</p>
            <div className="acts">
              <Copy text={message} />
              <button type="button" className="no" onClick={() => show({ name: "result" })}>Back</button>
            </div>
          </>
        ),
      };
    }
    return {
      h: `${who === "Your home" ? who : whole(who)} is waiting for ${whole(wait.from_home)}.`,
      sheet: (
        <>
          <p className="fact">{wait.item[0].toUpperCase() + wait.item.slice(1)}</p>
          <p className="lead">
            Since {longDate(wait.since)}.{" "}
            {route.state === "loop"
              ? "The records point back to a home we’ve already asked, so someone’s record is out of date."
              : reachable.includes(wait.from_conveyancer)
                ? `We asked ${wait.from_conveyancer}, but no record came back.`
                : `${wait.from_conveyancer} acts for that home, and has no website assistant we can ask.`}
          </p>
          <p className="src">{source}</p>
          <div className="acts">
            <button type="button" className="go" onClick={() => show({ name: "result", draft: true })}>Draft a message</button>
            <button type="button" className="no" onClick={() => show({ name: "start" })}>Ask again</button>
          </div>
        </>
      ),
    };
  }

  const found = view.name === "result" && seen?.route.state === "complete" && seen.route.blockers.length > 0;
  return (
    <main
      ref={page}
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
        <span className="sample">Sample homes and conveyancers</span>
      </header>
      <section className="hero">
        <h1 ref={title} tabIndex={-1}>{h}</h1>
        <section className="sheet" aria-label="Your assistant">{sheet}</section>
      </section>
      <StreetRow seen={seen} asking={view.name === "working" ? view.home : undefined} />
    </main>
  );
}

function Ask({ again, onAsk, onKey }: { again?: boolean; onAsk: (question: string) => void; onKey: () => void }) {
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
      <button type="button" className="link" onClick={onKey}>AI model settings</button>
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
