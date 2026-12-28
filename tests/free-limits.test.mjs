import assert from "node:assert/strict";
import { test } from "node:test";
import { dayUsedUp, withBackups, withWaiting } from "../src/lib/free-limits.ts";

const CHAT = "https://openrouter.ai/api/v1/chat/completions";
const GEMMA = "google/gemma-4-31b-it:free";
const FULL_MINUTE = '{"error":{"message":"Provider returned error","metadata":{"previous_errors":[{"message":"Rate limit exceeded: free-models-per-min. "}]}}}';
const FULL_DAY = '{"error":{"message":"Rate limit exceeded: free-models-per-day. "}}';

const GROQ = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MINUTE = '{"error":{"message":"Rate limit reached on requests per minute (RPM): Limit 10, Used 10, Requested 1. Please try again in 6s."}}';
const GROQ_DAY = '{"error":{"message":"Rate limit reached on requests per day (RPD): Limit 100, Used 100, Requested 1. Please try again in 14m24s."}}';

const setUp = (...replies) => {
  const sent = [];
  const waits = [];
  const pauses = [];
  const answer = async (to, init) => {
    const [status, text] = replies[sent.length] ?? [200, ""];
    sent.push(JSON.parse(init.body));
    return new Response(text, { status });
  };
  const fetch = withBackups(withWaiting(answer, { onWait: (on) => waits.push(on), pause: async (ms) => void pauses.push(ms) }));
  const ask = (url, model) => fetch(url, { method: "POST", body: JSON.stringify({ model, messages: [] }) });
  return { sent, waits, pauses, ask };
};

test("a free model gets free backups, and only free ones", async () => {
  const { sent, ask } = setUp();
  await ask(CHAT, GEMMA);
  assert.equal(sent[0].models[0], GEMMA);
  assert.ok(sent[0].models.length > 1 && sent[0].models.every((model) => model.endsWith(":free")));
  assert.deepEqual(sent[0].reasoning, { enabled: false });
});
test("a paid model, or another provider, is left exactly as chosen", async () => {
  for (const [url, model] of [[CHAT, "google/gemma-4-31b-it"], ["https://api.example/v1/chat/completions", "some:free"]]) {
    const { sent, ask } = setUp();
    await ask(url, model);
    assert.deepEqual(sent, [{ model, messages: [] }]);
  }
});
test("the model that answered is asked first next time, and the answer arrives whole", async () => {
  const stream = ': OPENROUTER PROCESSING\n\ndata: {"model":"nvidia/nemotron-3.5-lightning:free","choices":[]}\n\ndata: [DONE]\n\n';
  const { sent, ask } = setUp([200, stream]);
  assert.equal(await (await ask(CHAT, GEMMA)).text(), stream);
  await new Promise((resolve) => setTimeout(resolve, 20));
  await ask(CHAT, GEMMA);
  assert.equal(sent[1].model, "nvidia/nemotron-3.5-lightning:free");
  assert.equal(sent[1].models[0], sent[1].model);
  assert.ok(sent[1].models.includes(GEMMA));
});
test("a full minute is waited out", async () => {
  const { sent, waits, ask } = setUp([429, FULL_MINUTE], [200, "ok"]);
  assert.equal((await ask(CHAT, GEMMA)).status, 200);
  assert.equal(sent.length, 2);
  assert.deepEqual(waits, [true, false]);
});
test("waiting stops after three goes, and the refusal is passed on", async () => {
  const { sent, ask } = setUp(...Array(9).fill([429, FULL_MINUTE]));
  assert.equal((await ask(CHAT, GEMMA)).status, 429);
  assert.equal(sent.length, 4);
});
test("a used-up day is passed on at once", async () => {
  const { sent, waits, ask } = setUp([429, FULL_DAY]);
  const reply = await ask(CHAT, GEMMA);
  assert.equal(await reply.text(), FULL_DAY);
  assert.equal(sent.length, 1);
  assert.deepEqual(waits, []);
});
test("a model that must think is asked again in the plain way, once", async () => {
  const { sent, ask } = setUp([400, ""], [200, ""]);
  assert.equal((await ask(CHAT, "x/y:free")).status, 200);
  assert.deepEqual(sent[1], { model: "x/y:free", messages: [] });
});
test("another provider's full minute is waited out for as long as it says", async () => {
  const { sent, waits, pauses, ask } = setUp([429, GROQ_MINUTE], [200, "ok"]);
  assert.equal((await ask(GROQ, "openai/gpt-oss-120b")).status, 200);
  assert.deepEqual(sent[1], { model: "openai/gpt-oss-120b", messages: [] });
  assert.deepEqual([waits, pauses], [[true, false], [6500]]);
});
test("another provider's used-up day is passed on at once", async () => {
  const { sent, ask } = setUp([429, GROQ_DAY]);
  assert.equal((await ask(GROQ, "openai/gpt-oss-120b")).status, 429);
  assert.equal(sent.length, 1);
});
test("only a used-up day is called a used-up day", () => {
  assert.match(dayUsedUp({ body: FULL_DAY }), /OpenRouter.*midnight UTC/);
  assert.match(dayUsedUp({ body: GROQ_DAY }), /limit for the day/);
  assert.ok(![{ body: FULL_MINUTE }, { body: GROQ_MINUTE }, new Error("HTTP 429"), null].some(dayUsedUp));
});
