import assert from "node:assert/strict";
import { test } from "node:test";
import { filesFor, onceEach } from "../src/lib/own-files.ts";

const HOME = "https://mover.example";
const setUp = (statuses = []) => {
  const sent = [];
  const get = onceEach(async (url) => {
    sent.push(String(url));
    return new Response(`file ${sent.length}`, { status: statuses[sent.length - 1] ?? 200 });
  }, HOME);
  return { sent, get };
};

test("one of our own files is asked for once, even by two steps at the same time", async () => {
  const { sent, get } = setUp();
  const both = await Promise.all([get("/ask/a/links.json"), get(`${HOME}/ask/a/links.json`)]);
  assert.deepEqual(await Promise.all(both.map((reply) => reply.text())), ["file 1", "file 1"]);
  assert.equal(sent.length, 1);
});
test("records, permissions and other sites' files are always asked for again", async () => {
  const { sent, get } = setUp();
  for (const url of ["/record?home=x", "https://firm.example/ask/a/links.json", "https://firm.example/agent-manifest.json"]) {
    await get(url);
    await get(url);
  }
  await get("/ask/a/links.json", { method: "POST" });
  await get("/ask/a/links.json", { method: "POST" });
  assert.equal(sent.length, 8);
});
test("a file that failed to load is asked for again", async () => {
  const { sent, get } = setUp([500]);
  assert.equal((await get("/ask/a/links.json")).status, 500);
  assert.equal((await get("/ask/a/links.json")).status, 200);
  assert.equal(sent.length, 2);
});
test("each step's files are worked out from the list of assistants", () => {
  assert.deepEqual(filesFor([{ hocon: "./whose_move.network.json" }, { hocon: "./ask/a/b.network.json" }]), ["/ask/a/agent-manifest.json", "/ask/a/b.network.json", "/ask/a/links.json"]);
});
