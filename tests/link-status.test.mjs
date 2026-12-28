import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { registerLinkStatus } from "../public/conveyancer/link-status.js";

const HOMES = { "14 Mill Lane": "record_14_mill_lane", "52 Harbour View": "record_52_harbour_view" };
const RECORD = {
  home: "14 Mill Lane",
  conveyancer: "Alder & Finch",
  waiting_on_another_conveyancer: true,
  waiting_for: { item: "confirmation", from_home: "3 Orchard Close", from_conveyancer: "Briarwood Law", since: "2026-12-16" },
  our_own_outstanding_work: [],
};
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const action = (availability = "bridge") => {
  let registered;
  registerLinkStatus({ register: (a) => { registered = a; } }, { name: "get_link_status", conveyancer: "Alder & Finch", homes: HOMES, availability });
  return registered;
};
const serve = (response) => {
  const asked = [];
  globalThis.fetch = async (url) => { asked.push(url); return response; };
  return asked;
};

test("a home we don't act for gets no record, and none is read", async () => {
  const asked = serve(Response.json(RECORD));
  for (const home of ["3 Orchard Close", "12 Mill Lane", "Mill Lane", "", "constructor"]) {
    const result = await action().execute({ home });
    assert.equal(result.we_act_for_this_home, false);
    assert.ok(!("sly_data" in result) && !("waiting_for" in result));
  }
  assert.deepEqual(asked, []);
});

test("our own home's record comes back whole as private data, with dates in words for the model", async () => {
  const asked = serve(Response.json(RECORD));
  const result = await action().execute({ home: " 14 mill lane. " });
  assert.deepEqual(asked, ["/record?home=14%20Mill%20Lane"]);
  assert.deepEqual(result.sly_data, { record_14_mill_lane: RECORD });
  assert.equal(result.waiting_for.since, "16 December");
});

test("a record that can't be read is an error, not an answer", async () => {
  serve(new Response("", { status: 500 }));
  await assert.rejects(action().execute({ home: "14 Mill Lane" }), /could not be read/);
});

test("only the shared copy of the action answers other websites", () => {
  assert.deepEqual(action("bridge").callerOrigins, ["*"]);
  assert.deepEqual(action("local-only").callerOrigins, []);
});
