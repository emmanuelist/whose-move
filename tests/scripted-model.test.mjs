import assert from "node:assert/strict";
import { test } from "node:test";
import { checkReading } from "../public/mover/record-reading.js";
import { answerAs, SCRIPTED_MODEL, withScript } from "../public/scripted-model.js";
import { chainScript } from "../src/lib/chain-script.ts";
import { CONVEYANCERS } from "../src/lib/conveyancers.ts";

const tool = (name) => ({ function: { name } });
const user = (content) => ({ role: "user", content });
const chunks = (text) => text.split("\n\n").filter((line) => line.startsWith("data: {")).map((line) => JSON.parse(line.slice(6)).choices[0]);

test("a step becomes the stream a provider would send", () => {
  const [call, end] = chunks(answerAs(() => ({ tool: "look_up", input: { id: 1 } }), { messages: [] }));
  assert.deepEqual(call.delta.tool_calls[0].function, { name: "look_up", arguments: '{"id":1}' });
  assert.equal(end.finish_reason, "tool_calls");
  const [words, stop] = chunks(answerAs(() => ({ say: "Hello" }), { messages: [] }));
  assert.equal(words.delta.content, "Hello");
  assert.equal(stop.finish_reason, "stop");
});

test("only requests to the scripted model are answered, and those never leave", async () => {
  const sent = [];
  const send = withScript(async (url) => (sent.push(url), new Response("real")), () => ({ say: "scripted" }));
  const options = { method: "POST", body: JSON.stringify({ messages: [] }) };
  assert.match(await (await send(`${SCRIPTED_MODEL}/chat/completions`, options)).text(), /scripted/);
  assert.equal((await send("https://scripted-model.invalid/agent-manifest.json")).status, 404);
  assert.deepEqual(sent, []);
  assert.equal(await (await send("https://openrouter.ai/api/v1/chat/completions", options)).text(), "real");
  assert.equal(await (await send("https://scripted-model.invalid.example.com/v1/chat/completions", options)).text(), "real");
});

test("the script looks up each home once, then stops", () => {
  const messages = [user("What are 14 Mill Lane and 52 Harbour View each waiting for?")];
  const tools = [tool("website_get_link_status")];
  const next = () => chainScript({ messages, tools });
  const homes = [];
  for (let step = next(); step.tool; step = next()) {
    homes.push(step.input.home);
    messages.push({ role: "tool", content: "{}" });
  }
  assert.deepEqual(homes.sort(), ["14 Mill Lane", "52 Harbour View"]);
});

test("the script's reading of a note goes through the same check as a model's", () => {
  const names = CONVEYANCERS.map((c) => c.name);
  const read = (note) => checkReading(note, chainScript({ messages: [user(`The note: ${note}`)], tools: [tool("website_record_reading")] }).input, names);
  assert.equal(read("Everything our end is done. We can’t go further until we hear from Copperfield & Co."), null);
  assert.equal(read("We are waiting to hear from Dunmore Legal."), null);
  assert.match(read("Will come back to you when there’s news."), /listed/);
});

test("the script holds none of the facts", async () => {
  const { readFile } = await import("node:fs/promises");
  assert.doesNotMatch(await readFile(new URL("../src/lib/chain-script.ts", import.meta.url), "utf8"), /contract|December|\d\d? [A-Z]\w+ (Lane|Street|Road|Close|View)/);
});
