import assert from "node:assert/strict";
import { test } from "node:test";
import { fromNote, isDoneItself, isTheirs, questionFor, walk } from "../src/lib/chain.ts";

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
test("stops at a home whose client hasn't agreed, and at a note nobody has read", () => {
  assert.equal(walk({ A: { home: "A", permission: "refused" } }, "A").state, "locked");
  assert.equal(walk({ A: { home: "A", typed_note: "We are waiting." } }, "A").state, "note");
});
const note = { home: "3 Orchard Close", conveyancer: "Briarwood Law", typed_note: "…", updated_on: "2026-12-17", read_at: "" };
test("a read note leads to the one home its conveyancer could mean, and keeps its words", () => {
  const record = fromNote(note, { waiting_on: "Copperfield & Co", own_side_done: true });
  assert.equal(record.waiting_for.from_home, "27 Station Road");
  assert.equal(record.typed_note, note.typed_note);
  assert.equal(isDoneItself(record), true);
});
test("a note that could mean two homes, or its own, is not followed", () => {
  assert.equal(fromNote(note, { waiting_on: "Alder & Finch", own_side_done: true }), null);
  assert.equal(fromNote(note, { waiting_on: "Briarwood Law", own_side_done: true }), null);
});
test("a note that doesn't say their side is done never counts as ready", () => {
  assert.equal(isDoneItself(fromNote(note, { waiting_on: "Copperfield & Co", own_side_done: false })), false);
});
test("a conveyancer's record counts only for its own homes", () => {
  assert.equal(isTheirs({ home: "8 Church Street", conveyancer: "Dunmore Legal" }, "Dunmore Legal"), true);
  assert.equal(isTheirs({ home: "8 Church Street", conveyancer: "Dunmore Legal" }, "Copperfield & Co"), false);
  assert.equal(isTheirs({ home: "8 Church Street", conveyancer: "Copperfield & Co" }, "Copperfield & Co"), false);
});
test("one question can cover two homes", () => {
  assert.equal(questionFor("A", "B"), "What are A and B each waiting for, from which conveyancer, and since when?");
});
