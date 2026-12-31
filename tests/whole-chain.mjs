// Goes through the whole house chain in a real browser, three times: the last home's client says yes,
// says no, and closes the window without answering.
//   node tests/whole-chain.mjs                                  against this computer (see the README)
//   node tests/whole-chain.mjs https://whose-move.vercel.app    against the published sites
// It needs Google Chrome. A short script (src/lib/chain-script.ts) plays the AI model, so no key is
// needed: this tests everything except how well a real model follows its instructions. The first
// run presses the page's own "Try it without an AI key". The others go the way a visitor's key does.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { answerAs } from "../public/scripted-model.js";
import { chainScript } from "../src/lib/chain-script.ts";

const SITE = new URL(process.argv[2] ?? "http://localhost:3000").origin;
const MODEL_HOST = "https://model.invalid/v1"; // never reached: the script answers instead
/** The one fact Dunmore Legal may share only with its client's permission. */
const HELD = /signed contract|11 December/i;

const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
const playModel = (route) =>
  route.request().method() === "OPTIONS"
    ? route.fulfill({ status: 204, headers: cors })
    : route.fulfill({ headers: { ...cors, "content-type": "text/event-stream" }, body: answerAs(chainScript, route.request().postDataJSON()) });

async function run(browser, client) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await context.route(`${MODEL_HOST}/chat/completions`, playModel);
  const withKey = client !== "yes";
  if (withKey) await context.addInitScript(([site, host]) => {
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
  if (withKey) await page.locator("[data-agent-check=send]").click();
  else await page.getByText("Try it without an AI key").click();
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
    assert.match(await everything(), /A script played the AI/);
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
