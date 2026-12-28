import assert from "node:assert/strict";
import { test } from "node:test";
import { quickModelList } from "../src/lib/model-list.ts";

const LIST = "https://openrouter.ai/api/v1/models";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const setUp = (delay = 0, status = 200) => {
  const sent = [];
  const get = quickModelList(async (url) => {
    sent.push(String(url));
    await wait(delay);
    return new Response("the list", { status });
  }, 40);
  return { sent, get };
};

test("a slow list doesn't hold up a message, and is used once it arrives", async () => {
  const { sent, get } = setUp(80);
  await assert.rejects(get(LIST));
  await wait(80);
  assert.equal(await (await get(LIST)).text(), "the list");
  assert.equal(sent.length, 1);
});
test("a list is downloaded once", async () => {
  const { sent, get } = setUp();
  assert.equal(await (await get(LIST)).text(), "the list");
  assert.equal(await (await get(LIST)).text(), "the list");
  assert.equal(sent.length, 1);
});
test("a refused list is asked for again", async () => {
  const { sent, get } = setUp(0, 401);
  assert.equal((await get(LIST)).status, 401);
  await get(LIST);
  assert.equal(sent.length, 2);
});
test("other requests take as long as they need", async () => {
  const { sent, get } = setUp(80);
  const url = "https://openrouter.ai/api/v1/chat/completions";
  for (let i = 0; i < 2; i++) assert.equal((await get(url, { method: "POST" })).status, 200);
  assert.equal(sent.length, 2);
});
