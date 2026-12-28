"use client";

import { useEffect, useRef, useState } from "react";
import type { Permission, Step } from "@/lib/permission-rules";
import { type LinkRecord, longDate } from "@/lib/record-type";

type Seat = Permission & { fact?: LinkRecord["our_own_outstanding_work"][number] };

const siteName = (origin?: string) => (origin ? new URL(origin).host : "Someone in your house chain");

/** The visitor's own copy of the sample, named in the address after the #. */
const call = async (step?: Step): Promise<Seat> => {
  const headers = { "x-visit": decodeURIComponent(location.hash.slice(1)), "Content-Type": "application/json" };
  const response = await fetch("/permission", step ? { method: "POST", headers, body: JSON.stringify({ step }) } : { headers, cache: "no-store" });
  if (!response.ok) throw new Error();
  return response.json();
};

/** The client sees the one fact, who asked and who would see it, then decides. */
export function ClientSeat({ conveyancer, home }: { conveyancer: string; home: string }) {
  const [seat, setSeat] = useState<Seat | null>(null);
  const [state, setState] = useState<"" | "saving" | "failed">("");
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    call().then(setSeat, () => setState("failed"));
  }, []);

  const choose = async (step: Step) => {
    setState("saving");
    try {
      setSeat(await call(step));
      setState("");
      title.current?.focus();
      // The window that opened this page closes itself once the client has answered.
      if (window.parent !== window) window.parent.postMessage("answered", location.origin);
    } catch {
      setState("failed");
    }
  };

  const button = (step: Step, label: string, quiet = false) => (
    <button type="button" className={quiet ? "ask" : "ask solid"} disabled={state === "saving"} onClick={() => choose(step)}>{label}</button>
  );

  const fact = seat?.fact && (
    <dl>
      <dt>What they would see</dt>
      <dd><b>{seat.fact.item}</b>, since {longDate(seat.fact.since)}</dd>
      <dt>Who would see it</dt>
      <dd>The other homes in your chain, and their conveyancers</dd>
      <dt>What stays private</dt>
      <dd>Your name, your reasons and anything about money</dd>
    </dl>
  );

  const failed = state === "failed" && <p role="alert">That didn’t reach us. Check your connection and try again.</p>;
  const shell = (h: string, body: React.ReactNode) => (
    <section className="seat" aria-live="polite">
      <h1 ref={title} tabIndex={-1}>{h}</h1>
      {body}
      {failed}
      <p className="source">This is a sample. You are answering as {conveyancer}’s client, who owns {home}.</p>
    </section>
  );

  if (!seat) return shell("Your home, your choice", state !== "failed" && <p>Loading your request…</p>);
  switch (seat.state) {
    case "needed":
      return shell("Nobody has asked yet", <p>When someone in your house chain asks what {home} is waiting for, their request will be here.</p>);
    case "asked":
      return shell("Can we tell your chain this?", <>
        <p>{siteName(seat.asked_by)} asked what {home} is waiting for. We haven’t told them anything.</p>
        {fact}
        <div className="choices">{button("share", "Yes, share it")}{button("keep", "No, keep it private", true)}</div>
      </>);
    case "refused":
      return shell("We’re keeping it private", <>
        <p>If your chain checks, we’ll say you’d rather not share this, and nothing else. They can’t ask you again.</p>
        <div className="choices">{button("share", "Share it after all", true)}</div>
      </>);
    case "granted":
      return seat.contract_returned
        ? shell("Your contract is back", <p>Thank you. Our record now says {home} is ready to exchange.</p>)
        : shell("Your chain can see this now", <>
            {fact}
            <div className="choices">{button("return contract", "Return my signed contract")}{button("keep", "Stop sharing", true)}</div>
          </>);
  }
}
