import assert from "node:assert/strict";
import { test } from "node:test";
import { walk } from "../src/lib/chain.ts";

const waits = (home, from_home, work = []) => ({ [home]: { home, waiting_for: { from_home }, our_own_outstanding_work: work } });
const done = (home, work = []) => ({ [home]: { home, waiting_for: null, our_own_outstanding_work: work } });
const contract = { item: "Signed contract not yet returned", since: "2026-12-11" };

test("stops at the first home we have no record for", () => {
  assert.deepEqual(walk(waits("A", "B"), "A"), { state: "unread", home: "B", path: ["A"], blockers: [] });
  assert.deepEqual(walk({}, "A"), { state: "unread", home: "A", path: [], blockers: [] });
});
test("finds the home with work outstanding at the end of the chain", () => {
  const found = walk({ ...waits("A", "B"), ...waits("B", "C"), ...done("C", [contract]) }, "A");
  assert.equal(found.state, "complete");
  assert.deepEqual(found.blockers, [{ home: "C", ...contract }]);
});
test("reports two blockers when a waiting home also has its own work", () => {
  const found = walk({ ...waits("A", "B", [contract]), ...done("B", [contract]) }, "A");
  assert.deepEqual(found.blockers.map((b) => b.home), ["A", "B"]);
});
test("records that point in a circle are reported, not followed forever", () => {
  assert.equal(walk({ ...waits("A", "B"), ...waits("B", "A") }, "A").state, "loop");
});
test("a home named like an object property is not mistaken for a record", () => {
  assert.equal(walk(waits("A", "constructor"), "A").state, "unread");
});
