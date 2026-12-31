// Goes through the whole house chain in a real browser, three times: the last home's client says yes,
// says no, and closes the window without answering.
//   node tests/whole-chain.mjs                                  against this computer (see the README)
//   node tests/whole-chain.mjs https://whose-move.vercel.app    against the published sites
// It needs Google Chrome. The AI model is played by the short script below, so no key is needed:
// this tests everything except how well a real model follows its instructions.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const SITE = new URL(process.argv[2] ?? "http://localhost:3000").origin;
const MODEL_HOST = "https://model.invalid/v1"; // never reached: the script answers instead
const HOMES = ["14 Mill Lane", "52 Harbour View", "3 Orchard Close", "27 Station Road", "8 Church Street"];
/** The one fact Dunmore Legal may share only with its client's permission. */
const HELD = /signed contract|11 December/i;

/** What a model that follows its instructions would do next: one tool call, or null when it has finished. */
function nextCall({ tools = [], messages }) {
  const names = tools.map((tool) => tool.function.name);
  const used = messages.filter((message) => message.role === "tool").length;
  const request = messages.findLast((message) => message.role === "user").content;
  const homes = HOMES.filter((home) => request.includes(home));
  if (names.includes("website_get_my_move")) {
    if (used === 0) return ["website_get_my_move", {}];
    if (used > 1) return null;
    const { question } = JSON.parse(messages.findLast((message) => message.role === "tool").content);
    return [names.find((name) => name !== "website_get_my_move"), { request: question }];
  }
  if (names.includes("website_get_link_status")) return used < homes.length ? ["website_get_link_status", { home: homes[used] }] : null;
  if (used) return null;
  if (names.includes("website_record_reading")) {
    return ["website_record_reading", {
      waiting_on: "Copperfield & Co",
      waiting_words: "We can’t go further until we hear from Copperfield & Co.",
      own_side_done: true,
      done_words: "Everything our end is done.",
    }];
  }
  if (names.includes("website_ask_client_permission")) return ["website_ask_client_permission", {}];
  return [names[0], { request }]; // a messenger passes the request on
}

const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
function playModel(route) {
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  const call = nextCall(route.request().postDataJSON());
  const delta = call
    ? { role: "assistant", content: "", tool_calls: [{ index: 0, id: "call", type: "function", function: { name: call[0], arguments: JSON.stringify(call[1]) } }] }
    : { role: "assistant", content: "Done." };
  const chunk = (part, finish_reason) =>
    `data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", created: 1, model: "script", choices: [{ index: 0, delta: part, finish_reason }] })}\n\n`;
  return route.fulfill({
    headers: { ...cors, "content-type": "text/event-stream" },
    body: `${chunk(delta, null)}${chunk({}, call ? "tool_calls" : "stop")}data: [DONE]\n\n`,
  });
}

async function run(browser, client) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await context.route(`${MODEL_HOST}/chat/completions`, playModel);
  await context.addInitScript(([site, host]) => {
    if (location.origin !== site) return;
    sessionStorage.setItem("nsweb-byok-tab-key", "no-key-needed");
    sessionStorage.setItem("nsweb-byok-router", host);
    sessionStorage.setItem("nsweb-byok-model", "script");
  }, [SITE, MODEL_HOST]);
  const page = await context.newPage();
  const street = () => page.locator(".street").innerText();
  const everything = () => page.locator("main").innerText();
  const heading = (text) => page.getByRole("heading", { level: 1, name: text }).waitFor({ timeout: 60_000 });

  await page.goto(SITE);
  await page.locator("[data-agent-check=send]").click();
  // Every conveyancer is asked only after the visitor says so.
  for (const name of ["Alder & Finch", "Briarwood Law", "Copperfield & Co", "Dunmore Legal"]) {
    await heading(name);
    await page.getByText("Yes, ask them").click();
  }
  await heading("8 Church Street needs its client’s permission.");
  await page.getByText("Ask for permission").click();
  await page.getByText("Open the client’s page").waitFor({ timeout: 60_000 });
  assert.doesNotMatch(await everything(), HELD, "the fact was shown before the client had agreed");

  const [window] = await Promise.all([context.waitForEvent("page"), page.getByText("Open the client’s page").click()]);
  const seat = window.frameLocator("iframe");
  await seat.getByText("Can we tell your chain this?").waitFor({ timeout: 60_000 });

  if (client === "yes") {
    await seat.getByText("Yes, share it").click();
    await heading("It’s 8 Church Street’s move.");
    assert.match(await everything(), /Signed contract not yet returned/);
    assert.equal((await street()).match(/Ready to exchange once this is in/g)?.length, 4);
    // The client returns the contract on their own page, and the street catches up.
    const [own] = await Promise.all([context.waitForEvent("page"), page.getByText("return the contract as").click()]);
    await own.getByText("Return my signed contract").click();
    await own.getByText("Your contract is back").waitFor();
    await page.getByText("Check again").click();
    await heading("Everyone’s ready to exchange.");
    assert.equal((await street()).match(/Ready to exchange/g)?.length, 5);
  } else {
    if (client === "no") await seat.getByText("No, keep it private").click();
    else await window.close();
    await heading(client === "no" ? "8 Church Street is keeping this private." : "Permission asked for.");
    assert.doesNotMatch(await everything(), HELD, "the fact was shown without permission");
  }
  await context.close();
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const client of ["yes", "no", "closes the window"]) {
    const start = Date.now();
    await run(browser, client);
    console.log(`PASS  the client ${client === "closes the window" ? client : `says ${client}`}  (${((Date.now() - start) / 1000).toFixed(0)} s)`);
  }
} finally {
  await browser.close();
}
