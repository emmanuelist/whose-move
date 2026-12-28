import assert from "node:assert/strict";
import { test } from "node:test";
import { step, WITHOUT_ASKING } from "../src/lib/permission-rules.ts";

const asked = step(WITHOUT_ASKING, "ask", "https://mover.example");
const refused = step(asked, "keep");

test("asking twice makes one request, and keeps who asked first", () => {
  assert.equal(asked.state, "asked");
  assert.equal(step(asked, "ask", "https://other.example"), asked);
});
test("asking again after a refusal changes nothing", () => {
  assert.equal(step(refused, "ask"), refused);
});
test("nobody can share, refuse or return a contract before a request", () => {
  for (const action of ["share", "keep", "return contract"]) assert.equal(step(WITHOUT_ASKING, action).state, "needed");
});
test("the client can change their mind either way", () => {
  assert.equal(step(refused, "share").state, "granted");
  assert.equal(step(step(asked, "share"), "keep").state, "refused");
});
test("a contract can be returned only while the client is sharing", () => {
  assert.equal(step(step(asked, "share"), "return contract").contract_returned, true);
  assert.equal(step(refused, "return contract").contract_returned, undefined);
});
