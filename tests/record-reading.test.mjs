import assert from "node:assert/strict";
import { test } from "node:test";
import { checkReading } from "../public/mover/record-reading.js";

const NOTE = "Everything our end is done. We can’t go further until we hear from Copperfield & Co.";
const NAMES = ["Alder & Finch", "Briarwood Law", "Copperfield & Co", "Dunmore Legal"];
const good = {
  waiting_on: "Copperfield & Co",
  waiting_words: "We can't go further until we hear from Copperfield & Co.",
  own_side_done: true,
  done_words: "Everything our end is done.",
};
const check = (change, note = NOTE) => checkReading(note, { ...good, ...change }, NAMES);

test("a reading in the note's own words is accepted", () => {
  assert.equal(check({}), null);
  assert.equal(check({ own_side_done: false, done_words: "" }), null);
});
test("a conveyancer the note doesn't name is refused", () => {
  assert.match(check({ waiting_on: "Dunmore Legal" }), /does not name/);
  assert.match(check({ waiting_on: "Another Firm" }), /listed/);
});
test("words that aren't in the note are refused", () => {
  assert.match(check({ waiting_words: "We are waiting for Copperfield & Co to call" }), /not in the note/);
  assert.match(check({ done_words: "All our work is done" }), /not in the note/);
});
test("a note that says their side isn't finished can't be read as done", () => {
  const note = "Our side is not done yet. We are waiting to hear from Copperfield & Co.";
  assert.match(check({ waiting_words: "waiting to hear from Copperfield & Co", done_words: "Our side is not done yet" }, note), /does not say/);
});
