import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { AskButton } from "@/components/ask-button";
import { Assistant } from "@/components/assistant";
import { Home, HomeDefs } from "@/components/home";
import { questionFor } from "@/lib/chain";
import { type Conveyancer, CONVEYANCERS, findConveyancer } from "@/lib/conveyancers";
import { type FirmRecord, isLinkRecord, isLocked, longDate, tied, whole } from "@/lib/record-type";
import { recordsFor } from "@/lib/records";
import "./conveyancer.css";

export const generateStaticParams = () => CONVEYANCERS.map(({ slug }) => ({ firm: slug }));

export const viewport: Viewport = { themeColor: "#c4dadd" };

export async function generateMetadata({ params }: PageProps<"/firms/[firm]">): Promise<Metadata> {
  const conveyancer = findConveyancer((await params).firm);
  if (!conveyancer) return {};
  const title = `${conveyancer.name}, a sample conveyancer`;
  const description = `Ask what ${conveyancer.homes.join(" or ")} is waiting for in its house chain.`;
  const images = [{ url: `/previews/${conveyancer.slug}.jpg`, width: 1200, height: 630, alt: `${conveyancer.homes.join(" and ")}, drawn from the street.` }];
  return { title, description, openGraph: { title, description, type: "website", images }, twitter: { card: "summary_large_image", title, images } };
}

const AGREED: Record<Conveyancer["shares"], string> = {
  record: "Our client has agreed to share this much with it.",
  note: "Our client has agreed to share this much with it.",
  "with permission": "Our client decides what we can say about it.",
};

/** What the page can say without anyone asking. */
function Status({ record }: { record: FirmRecord }) {
  if (isLocked(record)) return <p>We can’t say what this home is waiting for <b>without our client’s permission</b>. Someone in the chain can ask for it.</p>;
  if (!isLinkRecord(record)) return <blockquote>{tied(record.typed_note)}</blockquote>;
  return (
    <>
      {record.waiting_for && (
        <p>
          Waiting for <b>{record.waiting_for.item}</b>, from {record.waiting_for.from_conveyancer}
          {record.waiting_for.since && `, since ${whole(longDate(record.waiting_for.since))}`}.
        </p>
      )}
      {record.our_own_outstanding_work.length === 0 && <p>Nothing left for us to do before exchange.</p>}
    </>
  );
}

export default async function ConveyancerPage({ params }: PageProps<"/firms/[firm]">) {
  const conveyancer = findConveyancer((await params).firm);
  if (!conveyancer) notFound();
  const records = recordsFor(conveyancer.slug);
  const one = conveyancer.homes.length === 1;

  return (
    <div className="conveyancer" data-firm={conveyancer.slug}>
      <HomeDefs />
      <header>
        <strong>{conveyancer.name}</strong>
        <span>Sample conveyancer</span>
      </header>
      <main>
        <section className="scene">
          <h1>What {one ? `is ${whole(conveyancer.homes[0])}` : "are our homes"} waiting for?</h1>
          <p className="lede">
            {one ? `We act for this home in a house chain. ${AGREED[conveyancer.shares]}` : "We act for two homes in one house chain. Both clients have agreed to share this much with it."}
          </p>
          <ul className={one ? "homes one" : "homes"}>
            {records.map((record) => (
              <li key={record.home}>
                <Home address={record.home} className={`front front-${record.home.split(" ")[0]}`} />
                <div className="record">
                  <h2>{record.home}</h2>
                  <Status record={record} />
                  <p className="source">{isLinkRecord(record) || isLocked(record) ? "Our record, updated" : "Typed by us on"} {whole(longDate(record.updated_on))}</p>
                  <AskButton question={questionFor(record.home)}>
                    Ask about this home<span className="sr-only">, {record.home}</span>
                  </AskButton>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section id="assistant" className="desk" aria-labelledby="assistant-title">
          <h2 id="assistant-title">Ask our assistant</h2>
          <p>It reads our records each time you ask. Other websites’ assistants can ask it the same thing.</p>
          <Assistant homes={conveyancer.homes} />
          <noscript>The assistant needs JavaScript. Our records are on this page without it.</noscript>
        </section>
      </main>
      <footer>
        <p>
          {conveyancer.name} is made up, and so are its homes, clients and dates. It is part of Whose Move, a
          demonstration.
        </p>
      </footer>
    </div>
  );
}
