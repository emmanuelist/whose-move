// What a model says a note means is only a suggestion. This code accepts it when the words it
// quotes, and the conveyancer it names, are really in the note.
const plain = (text) => text.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const FINISHED = /\b(done|finished|complete|completed|ready|nothing (left|more|outstanding|to do))\b/;
const NOT_YET = /\b(not|isn't|aren't|haven't|hasn't|until|once|when|nearly|almost)\b/;

export function checkReading(note, { waiting_on, waiting_words, own_side_done, done_words }, conveyancers) {
  const whole = plain(note);
  const quoted = (words) => plain(words).length >= 8 && whole.includes(plain(words));
  if (!conveyancers.includes(waiting_on)) return "waiting_on must be one of the conveyancers listed.";
  if (!quoted(waiting_words)) return "waiting_words is not in the note. Copy it exactly.";
  if (!plain(waiting_words).includes(plain(waiting_on))) return `waiting_words does not name ${waiting_on}.`;
  if (own_side_done) {
    if (!quoted(done_words)) return "done_words is not in the note. Copy it exactly.";
    if (!FINISHED.test(plain(done_words)) || NOT_YET.test(plain(done_words))) return "done_words does not say their own side is done.";
  }
  return null;
}

export function registerReading(actions, { name, conveyancers }) {
  actions.register({
    name,
    description: "Record what one conveyancer's note says. Use only what is written in the note.",
    effect: "read",
    availability: "local-only",
    slyData: { reads: ["note"], writes: ["reading"] },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["waiting_on", "waiting_words", "own_side_done", "done_words"],
      properties: {
        waiting_on: { type: "string", enum: conveyancers, description: "The conveyancer the note says they are waiting to hear from." },
        waiting_words: { type: "string", maxLength: 400, description: "The words of the note that say so, copied exactly, including that conveyancer's name." },
        own_side_done: { type: "boolean", description: "True only if the note says their own side has nothing left to do." },
        done_words: { type: "string", maxLength: 400, description: "The words of the note that say their own side is done, copied exactly. Empty if it doesn't say." },
      },
    },
    execute: async (reading, { slyData } = {}) => {
      const reason = checkReading(String(slyData?.note ?? ""), reading, conveyancers);
      if (reason) return { ok: false, reason };
      return { ok: true, sly_data: { reading: { waiting_on: reading.waiting_on, own_side_done: reading.own_side_done } } };
    },
  });
}
