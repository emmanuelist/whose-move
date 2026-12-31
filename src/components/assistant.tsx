"use client";

import { useEffect, useState } from "react";
import { handleFreeLimits } from "@/lib/free-limits";
import { quickModelList } from "@/lib/model-list";
import type { ReadRecord } from "@/lib/chain";
import { isLinkRecord, isLocked, longDate } from "@/lib/record-type";

type Turn = { text: string; slyData?: Record<string, ReadRecord>; privateData?: unknown[] };
type Engine = {
  mockLLM: boolean;
  publisherFundedLLM: boolean;
  byokKey?: string;
  runTurn: (...args: unknown[]) => Promise<Turn>;
};

// The runtime fills these slots itself, so React must leave them alone.
const SLOTS = `
  <div data-ns-slot="chat"></div>
  <details class="model"><summary>AI model settings</summary><div data-ns-slot="settings"></div></details>
  <div data-ns-slot="header"></div>
  <div data-ns-slot="agents"></div>`;

const line = (tag: string, text: string, className = "") => {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
};

/** The facts under an answer come from the record itself, never from the model's wording. */
function recordCard(record: ReadRecord) {
  const card = document.createElement("div");
  card.className = "read";
  const facts = document.createElement("dl");
  const fact = (term: string, value: string) => facts.append(line("dt", term), line("dd", value));
  if (isLocked(record)) fact("Permission", { needed: "Our client hasn’t been asked", asked: "Our client has been asked", refused: "Our client said no" }[record.permission]);
  else if (!isLinkRecord(record)) fact("We typed", `“${record.typed_note}”`);
  else {
    const waiting = record.waiting_for;
    if (waiting) {
      fact("Waiting for", waiting.item);
      fact("From", waiting.from_conveyancer);
      if (waiting.since) fact("Since", longDate(waiting.since));
    }
    for (const work of record.our_own_outstanding_work) fact("Still to do", `${work.item}, since ${longDate(work.since)}`);
    if (!record.our_own_outstanding_work.length) fact("Our side", "Nothing left to do before exchange");
  }
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(record.read_at));
  card.append(line("h3", record.home), facts, line("p", `${record.conveyancer}’s record, read today at ${time}`, "source"));
  return card;
}

export function Assistant({ homes }: { homes: string[] }) {
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    let engine: Engine | undefined;
    const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(`#agent-app ${selector}`);
    const needsKey = () =>
      !engine || (!engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo"));

    const start = async () => {
      handleFreeLimits();
      window.fetch = quickModelList(window.fetch.bind(window));
      const runtime = "/runtime/index.js"; // served as published, outside the app's own bundle
      const { boot } = await import(/* turbopackIgnore: true */ /* webpackIgnore: true */ runtime);
      engine = (await boot("#agent-app", { originUrl: location.origin })).engine as Engine;

      const greeting = find("#ns-msgs .ns-msg.bot");
      if (greeting) {
        greeting.textContent = needsKey()
          ? "To ask me, first add a key from an AI provider in AI model settings, below. A free one works. It stays in this browser and goes only to that provider."
          : `Ask me what ${homes.join(" or ")} is waiting for.`;
      }
      const input = find<HTMLInputElement>("#ns-input");
      input?.setAttribute("aria-label", "Your question");
      find("#ns-msgs")?.setAttribute("aria-live", "polite");
      const settings = find<HTMLDetailsElement>(".model");
      if (settings) settings.open = false;

      const run = engine.runTurn.bind(engine);
      engine.runTurn = async (...args) => {
        const asked = new Date().toISOString();
        const turn = await run(...args);
        // Private data from earlier questions comes back too, so show only what was read just now.
        const fresh = Object.values(turn.slyData ?? {}).filter((record) => record.read_at >= asked);
        setTimeout(() => find("#ns-msgs")?.append(...fresh.map(recordCard)), 50);
        // A note is shown only as it was typed. A model may reword it, so its version isn't kept.
        const text = fresh.length && fresh.every((record) => "typed_note" in record) ? "This is what we typed, word for word." : turn.text;
        return { ...turn, text, privateData: [] }; // the card replaces the panel's raw printout
      };
    };

    const ask = (event: Event) => {
      const input = find<HTMLInputElement>("#ns-input");
      if (!input) return;
      input.value = (event as CustomEvent<string>).detail;
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById("assistant")?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
      if (needsKey()) {
        const settings = find<HTMLDetailsElement>(".model");
        if (settings) settings.open = true;
        find("#ns-key")?.focus({ preventScroll: true });
      } else {
        find<HTMLButtonElement>("#ns-send")?.click();
      }
    };

    addEventListener("ask", ask);
    start().catch((error) => {
      console.error("The assistant could not start", error);
      setProblem(true);
    });
    return () => removeEventListener("ask", ask);
  }, [homes]);

  return (
    <>
      {problem && <p role="alert">The assistant couldn’t load. Refresh the page to try again.</p>}
      <div id="agent-app" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SLOTS }} />
    </>
  );
}
