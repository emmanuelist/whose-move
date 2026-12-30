# Whose Move

Everyone in your house chain says they're waiting on someone else. Whose Move finds what they're all waiting for.

In development. The homes, conveyancers, clients and dates are made up.

| Site | What it can say |
|---|---|
| [Whose Move](https://whose-move.vercel.app) | Asks the conveyancers, one at a time, each after you agree |
| [Alder & Finch](https://whose-move-alder-finch.vercel.app) | A full record for two homes |
| [Briarwood Law](https://whose-move-briarwood-law.vercel.app) | Only a sentence someone typed |
| [Copperfield & Co](https://whose-move-copperfield-co.vercel.app) | A full record for one home |
| [Dunmore Legal](https://whose-move-dunmore-legal.vercel.app) | Nothing until its client agrees |

## How it works

Each conveyancer's site publishes its own assistant. The mover's assistant runs in your browser, on an AI model you choose, and asks theirs.

- **Records state the facts, not the AI.** Conveyancers' records travel beside the assistants' words, and `src/lib/chain.ts` follows them from home to home.
- **A typed note is checked.** The AI suggests what it means. `public/mover/record-reading.js` accepts that only if the words it quotes are really in the note.
- **A client's permission is kept by the conveyancer's server.** Until the client agrees, `src/lib/records.ts` sends out nothing about what is outstanding. Asking twice, or again after a refusal, changes nothing.
- **Your AI key stays in your browser** and goes only to the provider you choose. If a free OpenRouter model is busy, `src/lib/free-limits.ts` lets another free one answer. A free OpenRouter account allows 50 requests a day. A full run takes 21, or up to 27 in our tests when the free model skips a step and is asked again, so count on one full run a day and sometimes two. Groq’s free plan allowed 100 when we checked. If you reach the limit for the minute, the page waits and carries on.

## What to know before relying on it

- No real conveyancer publishes this today. They would need to, with their clients' permission.
- The five sites have separate web addresses but share one server and one codebase.
- You play Dunmore Legal's client yourself. That page has no login, so it is a sample, not a security design.
- Permissions are kept for up to a day in a store that may forget sooner. If it does, permission is needed again.
- It has not been tested with people who are moving home.

## Run it

Needs Node.js 22 or newer and pnpm.

```bash
pnpm install
pnpm build && pnpm start
```

In a second terminal, start the conveyancers' sites, then open http://localhost:3000:

```bash
node tests/local-sites.mjs
```

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

`public/runtime/` is the Open Agentic Web challenge's runtime, unchanged.
