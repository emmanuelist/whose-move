/** The homes, drawn from the same few parts. The ground line is y=260 on every front. */
const r = (c: string, x: number, y: number, w: number, h: number, o = "") => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" ${o}/>`;
const win = (x: number, y: number, w = 28, h = 40, hall = 0) => { const n = hall ? 3 : 2, v = Array.from({ length: n - 1 }, (_, i) => `M${x + w * (i + 1) / n} ${y}v${h}`).join("");
  return `<g class="${hall ? "hall" : "up"}">${r("trim", x - 4, y - 8, w + 8, 6)}${r("cast", x - 4, y - 2, w + 8, 2)}${r("", x - 1.5, y - 1.5, w + 3, h + 3, 'fill="#0a0b1c"')}${r("", x, y, w, h, 'fill="url(#glass)"')}${r("lit", x, y, w, h)}<path class="cur" d="M${x} ${y}h${w}l-${w * .16} ${h * .16}Q${x + w * .8} ${y + h * .6} ${x + w * .9} ${y + h}h${w * .1}V${y}z M${x} ${y}v${h}h${w * .1}Q${x + w * .2} ${y + h * .6} ${x + w * .16} ${y + h * .16}z"/>${r("blind", x, y, w, h)}${r("slit", x + w * .5 - 1.6, y + 2, 3.2, h - 2)}<path class="bars" d="${v}M${x} ${y + (hall ? h * .3 : h / 2)}h${w}"/>${r("cast", x, y, w, 4)}${r("cast", x, y, 2.5, h)}${r("trim", x - 5, y + h + 1, w + 10, 5)}${r("hi", x - 5, y + h + 1, w + 10, 1.2)}${r("cast", x - 4, y + h + 6, w + 8, 4)}</g>`; };
const door = (x: number, h = 62, w = 32) => { const y = 260 - h; return `<path class="spill" d="M${x} 260h${w}l22 30h-${w + 44}z" fill="url(#spill)"/>${r("trim", x - 6, y - 18, w + 12, h + 18)}${r("cast", x - 6, y - 12, w + 12, 3)}<g class="fan">${r("", x, y - 13, w, 11, 'fill="url(#glass)"')}${r("lit", x, y - 13, w, 11)}</g>${r("", x, y, w, h, 'fill="#0a0b1c"')}<g>${r("leaf", x + 1.5, y + 1.5, w - 3, h - 1.5)}${[[5, 7], [18, 7], [5, 33], [18, 33]].map(([a, b]) => r("cast", x + a, y + b, 9, b < 9 ? 20 : 18) + r("hi", x + a, y + b + (b < 9 ? 20 : 18), 9, 1)).join("")}<circle cx="${x + w - 5}" cy="${y + h * .52}" r="1.7" fill="#e8c987"/></g><g class="open">${r("", x, y, w, h, 'fill="url(#hall)"')}<path d="M${x} ${y}l9 5v${h - 1}l-9-4z" fill="#8d2f20"/><path d="M${x} ${y}l9 5v${h - 1}" stroke="#ffb184" stroke-width="1" fill="none"/></g>${r("cast", x, y, w, 4)}${r("trim", x - 9, 256, w + 18, 4)}`; };
const pots = (x: number, y: number, n: number) => r("roof", x, y, n * 11 + 4, 70) + r("cast", x, y, 5, 70) + r("hi", x + n * 11 + 1, y, 3, 70) + r("roof", x - 2, y, n * 11 + 8, 5) + Array.from({ length: n }, (_, i) => `<path d="M${x + 4 + i * 11} ${y}l1-10h6l1 10z" fill="#7a4438"/>`).join("");
const roof = (d: string) => `<path class="roof" d="${d}"/><path d="${d}" fill="url(#slate)"/><path d="${d}" fill="url(#roofl)"/>`;
const wall = (d: string, tex?: string) => `<path class="base" d="${d}"/>${tex ? `<path d="${d}" fill="url(#${tex})"/>` : ""}<path d="${d}" fill="url(#side)"/><path d="${d}" fill="url(#fall)"/><path class="warm" d="${d}"/>`;
const eaves = (y: number, w = 208) => r("trim", 100 - w / 2, y - 3, w, 5) + r("cast", 0, y + 2, 200, 7);
const box = (y: number) => `M0 ${y}H200V260H0z`;
const FRONTS: Record<string, () => string> = {
  "14 Mill Lane": () => pots(148, 46, 2) + roof("M-4 112 L100 38 L204 112Z") + wall(box(110), "brick") + eaves(112) + win(26, 136) + win(86, 136) + win(146, 136) + win(22, 202, 58, 40, 1) + door(138),
  "3 Orchard Close": () => pots(18, 26, 3) + wall(box(66)) + r("trim", -3, 60, 206, 8) + r("cast", 0, 68, 200, 8) + r("trim", 0, 188, 200, 4) + r("cast", 0, 192, 200, 3) + win(26, 86) + win(86, 86) + win(146, 86) + win(26, 139) + win(86, 139) + win(146, 139) + win(108, 206, 66, 38, 1) + door(34, 52),
  "27 Station Road": () => pots(90, 70, 1) + wall("M0 260V134L50 64 100 134 150 64 200 134V260Z", "stone") + `<path d="M-4 140L50 64 100 134 150 64 204 140" fill="none" stroke="#0a0b1c" stroke-opacity=".45" stroke-width="7" transform="translate(0 6)"/><path d="M-4 138L50 62 100 132 150 62 204 138" fill="none" stroke="#e9dcd6" stroke-opacity=".55" stroke-width="6"/>` + win(36, 136) + win(136, 136) + win(22, 202, 58, 40, 1) + door(134),
  "8 Church Street": () => pots(148, 28, 3) + roof("M-5 92 L30 44 H170 L205 92Z") + wall(box(90), "brick") + eaves(92) + r("trim", 0, 168, 200, 4) + r("cast", 0, 172, 200, 3) + win(26, 112) + win(86, 112) + win(146, 112) + win(112, 200, 66, 42, 1) + door(38, 62),
  "52 Harbour View": () => r("roof", 148, 4, 30, 22) + wall(box(26), "stone") + r("trim", -2, 18, 204, 9) + r("cast", 0, 27, 200, 8) + [48, 98, 148].map(y => win(20, y, 42, 28) + win(79, y, 42, 28) + win(138, y, 42, 28)).join("") + win(20, 204, 66, 38, 1) + door(128, 54),
};

const lamp = `<circle class="halo" cx="2" cy="150" r="52"/><path class="post" d="M.5 262V162h3v100zM-3 257h10v5H-3zM-5 162l3-17h8l3 17zM-3 143h10l-5-7z"/><rect class="bulb" x="-1" y="147" width="6" height="12"/>`;

/** The shape of each front, so evening shade can fall on it. */
const OUTLINES: Record<string, string> = {
  "14 Mill Lane": "M0 260V112L100 38 200 112V260z",
  "3 Orchard Close": box(60),
  "27 Station Road": "M0 260V134L50 64 100 134 150 64 200 134V260Z",
  "8 Church Street": "M0 260V92L30 44H170L200 92V260z",
  "52 Harbour View": box(16),
};
const PAVEMENT = `${r("pave", 0, 260, 200.6, 24)}${r("kerb", 0, 284, 200.6, 6)}<path d="M0 266h200M40 260l-8 24M90 260l-3 24M140 260l3 24M186 260l8 24" stroke="#0a0b1c" stroke-opacity=".35" fill="none"/>`;
const LIGHT = `<ellipse class="glow" cx="54" cy="236" rx="66" ry="56" fill="url(#halo)"/><ellipse class="pool" cx="100" cy="262" rx="104" ry="24" fill="url(#halo)"/>${lamp}`;

const DEFS = `<pattern id="brick" width="14" height="9" patternUnits="userSpaceOnUse"><path d="M0 .5h14M0 5h14M4 0v5M11 5v4" stroke="#000" stroke-opacity=".2" fill="none"/><path d="M0 1.3h14M0 5.8h14" stroke="#fff" stroke-opacity=".05" fill="none"/></pattern>
  <pattern id="stone" width="34" height="20" patternUnits="userSpaceOnUse"><path d="M0 .5h34M0 10.5h34M14 0v10M28 10v10" stroke="#000" stroke-opacity=".16" fill="none"/><path d="M0 1.5h34M0 11.5h34" stroke="#fff" stroke-opacity=".06" fill="none"/></pattern>
  <pattern id="slate" width="12" height="8" patternUnits="userSpaceOnUse"><path d="M0 .5h12M0 4.5h12M3 0v4M9 4v4" stroke="#000" stroke-opacity=".35" fill="none"/><path d="M0 1.4h12M0 5.4h12" stroke="#fff" stroke-opacity=".07" fill="none"/></pattern>
  <linearGradient id="fall" x2="0" y2="1"><stop stop-color="#0a0b1e" stop-opacity=".5"/><stop offset=".16" stop-color="#0a0b1e" stop-opacity="0"/><stop offset="1" stop-color="#0a0b1e" stop-opacity=".34"/></linearGradient>
  <linearGradient id="side"><stop stop-color="#0a0b1e" stop-opacity=".42"/><stop offset=".12" stop-color="#0a0b1e" stop-opacity=".06"/><stop offset=".86" stop-color="#ff9c6b" stop-opacity=".06"/><stop offset="1" stop-color="#ffb184" stop-opacity=".42"/></linearGradient>
  <linearGradient id="roofl" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
  <linearGradient id="glass" x2=".6" y2="1"><stop stop-color="#5b5686"/><stop offset=".35" stop-color="#1d1f3f"/><stop offset="1" stop-color="#0e1026"/></linearGradient>
  <radialGradient id="room" cy=".72" r=".85"><stop stop-color="#fff0bf"/><stop offset=".45" stop-color="#ffcb62"/><stop offset="1" stop-color="#d9822f"/></radialGradient>
  <linearGradient id="hall" x2="0" y2="1"><stop stop-color="#ffc55a"/><stop offset=".55" stop-color="#ffe6a3"/><stop offset="1" stop-color="#ffd277"/></linearGradient>
  <linearGradient id="spill" x2="0" y2="1"><stop stop-color="#ffd987" stop-opacity=".85"/><stop offset="1" stop-color="#ffc95e" stop-opacity="0"/></linearGradient>
  <radialGradient id="halo"><stop stop-color="#ffdf9a" stop-opacity=".8"/><stop offset=".35" stop-color="#ffc95e" stop-opacity=".28"/><stop offset="1" stop-color="#ffc95e" stop-opacity="0"/></radialGradient>`;

/** Shared patterns and light. Render once on any page that draws a home. */
export const HomeDefs = () => (
  <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
    <defs dangerouslySetInnerHTML={{ __html: DEFS }} />
  </svg>
);

/** One home's front. Its colours come from the CSS around it. */
export const Home = ({ address, className }: { address: string; className?: string }) => (
  <svg
    className={className}
    viewBox="-6 0 212 266"
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: FRONTS[address]() }}
  />
);

/** The same front in the evening street, on its piece of pavement beside a lamp. */
export const StreetFront = ({ address }: { address: string }) => (
  <svg
    className="front"
    viewBox="0 0 200 290"
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: `${PAVEMENT}${FRONTS[address]()}<path class="dim" d="${OUTLINES[address]}"/>${LIGHT}` }}
  />
);
