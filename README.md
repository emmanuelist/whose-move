# Whose Move

Everyone in your house chain says they're waiting on someone else. Whose Move finds what they're all waiting for.

**[Try it: whose-move.vercel.app](https://whose-move.vercel.app)** · **[Watch the video (1:53)](https://youtu.be/GPJpQm172xg)**, narrated by an AI voice from elevenlabs.io

![The answer: “It’s 8 Church Street’s move.” Five homes on a street at dusk. One has its door open and its lights on, and its contract hasn’t been returned since 11 December. The other four are ready once it is in.](public/previews/the-answer.jpg)

In England and Wales, people often buy and sell at the same time, so homes are tied together in a chain and nobody can move until everyone is ready. Each home can have a different conveyancer, and each conveyancer knows only its own part. The government says buyers and sellers ["often can't see which elements of their transaction have been progressed, what remains outstanding, or who is responsible for delays"](https://www.gov.uk/government/consultations/home-buying-and-selling-reform/outcome/home-buying-and-selling-reform-roadmap).

No single website can answer that. In Whose Move, each conveyancer's website has its own assistant and decides what it will say. Yours asks them one at a time, each after you agree, until it reaches the home that everyone is waiting for.

This is a working demonstration. The homes, conveyancers, clients and dates are made up.

## Try it

1. Open [Whose Move](https://whose-move.vercel.app) and choose **Try it without an AI key**. A short script plays the AI, and the page says so. The five websites, their records and the permission step work exactly as they do with a real model.
2. Agree to each question. The street fills in as each conveyancer answers.
3. The last one can't answer without its client's permission. Ask for it, then answer as that client in the window that opens. Try "No" as well.

To run it with a real AI model, choose **Ask** and add a key. [OpenRouter](https://openrouter.ai/settings/keys) and [Groq](https://console.groq.com/keys) have free ones, and a full run takes one to two minutes. The page also offers Google, Otari, OpenAI and Anthropic, which we haven't tested.

| Site | What it can say |
|---|---|
| [Alder & Finch](https://whose-move-alder-finch.vercel.app) | A full record for two homes |
| [Briarwood Law](https://whose-move-briarwood-law.vercel.app) | Only a sentence someone typed |
| [Copperfield & Co](https://whose-move-copperfield-co.vercel.app) | A full record for one home |
| [Dunmore Legal](https://whose-move-dunmore-legal.vercel.app) | Nothing about what is outstanding until its client agrees |

## How it works

```
Your browser                                       Each conveyancer's own website
  your assistant  ── one question, if you agree ─▶   its assistant ─▶ its record
  the street      ◀── the record, beside the words ──┘
        │
        └─ src/lib/chain.ts reads the record and works out who to ask next
```

- **Records state the facts, not the AI.** Each record travels in a private field beside the assistants' words. [`src/lib/chain.ts`](src/lib/chain.ts) follows the records from home to home, not the assistants' replies.
- **A typed note is checked.** The AI suggests what the note means. [`record-reading.js`](public/mover/record-reading.js) accepts that only if the words it quotes are really in the note.
- **A client's permission is kept by the conveyancer's server, not by its AI.** Until the client agrees, the record it gives out says only that permission is needed ([`src/lib/records.ts`](src/lib/records.ts)). The client's own page shows them first what would be shared. Asking twice, or again after a refusal, changes nothing ([`permission-rules.ts`](src/lib/permission-rules.ts)).
- **Each question can go to only one conveyancer.** Once the page knows who is next, it uses an assistant that can reach that website and no other ([`agent-files.ts`](src/lib/agent-files.ts)).
- **A skipped step is asked again.** Small free models sometimes reply without doing their job. [`src/lib/ask.ts`](src/lib/ask.ts) checks that the job was done, not that the reply sounds right.
- **Your AI key stays in your browser** and goes only to the provider you choose.

## Check it yourself

These need no key.

Dunmore Legal's record, before anyone has asked its client. It says permission is needed and nothing about what is outstanding:

```bash
curl "https://whose-move-dunmore-legal.vercel.app/record?home=8%20Church%20Street"
```

The Open Agentic Web's own check of any of the five sites:

```bash
git clone https://github.com/cognizant-ai-labs/agentic-web && cd agentic-web
node conformance/check_site.mjs https://whose-move.vercel.app
```

The whole story in a real browser, on the published sites, with the AI played by the same short script. The client says yes, says no, then closes the window without answering. Needs Google Chrome:

```bash
pnpm install
node tests/whole-chain.mjs https://whose-move.vercel.app
```

## Results with real AI models

Our own runs of the whole chain on the published sites, 28 to 31 December 2026. Each run started in a fresh browser and counted only if it named the right home, document and date, showed nothing private early, and saw the contract come back.

| Free model | Finished | Time |
|---|---|---|
| Qwen 3.5 4B on a laptop | 20 of 20 | 76 to 121 seconds |
| gpt-oss-120b on Groq | 3 of 3 | 126 to 128 seconds, mostly waiting for the limit of 10 requests a minute |
| OpenRouter's free models | 4 of 6 | 66 to 202 seconds |

- In the 20 laptop runs the client said yes 12 times, said no 4 times and closed the window 4 times. Two earlier versions finished 16 and 17 of 20.
- One OpenRouter run failed because the model skipped a step, which led to the "asked again" rule above. The other reached the answer, then used up the day's free requests before the last check.

## Free limits

- **OpenRouter** allows 50 free requests a day. A full run takes 21, or up to 27 in our tests when a step is asked again, so count on one full run a day and sometimes two. If one free model is busy, another answers.
- **Groq** allowed 100 a day when we checked, and 10 a minute. The page waits and carries on.

## What to know before relying on it

- No real conveyancer publishes this today. They would need to, with their clients' permission.
- It has not been tested with people who are moving home.
- The five sites have separate web addresses but share one server and one codebase.
- You play Dunmore Legal's client yourself. That page has no login, so it is a sample, not a security design.
- Permissions are kept for up to a day in a store that may forget sooner. If it does, permission is needed again.

## Run it on your computer

Needs Node.js 22.18 or newer, pnpm, and an internet connection: the build downloads two fonts from Google.

```bash
pnpm install
pnpm build && pnpm start
```

In a second terminal, start the conveyancers' sites, then open http://localhost:3000:

```bash
node tests/local-sites.mjs
```

With both running, `node tests/whole-chain.mjs` goes through the whole chain. The other checks are `pnpm lint`, `pnpm typecheck` and `pnpm test`. GitHub runs all of them on every change.

## Let a script play your AI

[`public/scripted-model.js`](public/scripted-model.js) is one file with no dependencies. Copy it into any site built on the Open Agentic Web runtime, so visitors can try the site without a key and you can test it for free. You write a function that gets each request and returns the next step:

```js
import { playModel, SCRIPTED_MODEL } from "./scripted-model.js";

playModel(({ messages }) =>
  messages.at(-1).role === "tool"
    ? { say: "Done." }
    : { tool: "website_get_status", input: { id: "42" } });
```

Then give the runtime's `Engine` these options: `byokKey: "script"`, `routerOverride: SCRIPTED_MODEL`, `modelOverride: "script"`. Requests to that address are answered in the page and never sent. Everything else, including calls to other websites' assistants, runs as usual.

[`src/lib/chain-script.ts`](src/lib/chain-script.ts) is the script for this site. It chooses steps and holds no facts about any home. It shows that the websites work together, not how well a real model does, so tell people when a script is playing the AI.

## Licence and what we built

The code is under the [Apache 2.0 licence](LICENSE), so you can reuse it.

`public/runtime/` is the [Open Agentic Web runtime](https://github.com/cognizant-ai-labs/agentic-web), unchanged, under its own Apache 2.0 licence. The rest was written for this project, with help from an AI coding assistant, Claude Code.
