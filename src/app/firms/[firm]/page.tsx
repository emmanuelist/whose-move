import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { AskButton } from "@/components/ask-button";
import { Assistant } from "@/components/assistant";
import { Home, HomeDefs } from "@/components/home";
import { CONVEYANCERS, findConveyancer } from "@/lib/conveyancers";
import { longDate } from "@/lib/record-type";
import { recordsFor } from "@/lib/records";
import "./conveyancer.css";

export const generateStaticParams = () => CONVEYANCERS.map(({ slug }) => ({ firm: slug }));

export const viewport: Viewport = { themeColor: "#c4dadd" };

export async function generateMetadata({ params }: PageProps<"/firms/[firm]">): Promise<Metadata> {
  const conveyancer = findConveyancer((await params).firm);
  if (!conveyancer) return {};
  const title = `${conveyancer.name}, a sample conveyancer`;
  const description = `Ask what ${conveyancer.homes.join(" or ")} is waiting for in its house chain.`;
  return { title, description, openGraph: { title, description, type: "website" }, twitter: { card: "summary_large_image", title } };
}

export default async function ConveyancerPage({ params }: PageProps<"/firms/[firm]">) {
  const conveyancer = findConveyancer((await params).firm);
  if (!conveyancer) notFound();
  const records = recordsFor(conveyancer.slug);

  return (
    <div className="conveyancer">
      <HomeDefs />
      <header>
        <strong>{conveyancer.name}</strong>
        <span>Sample conveyancer</span>
      </header>
      <main>
        <section className="scene">
          <h1>What are our homes waiting for?</h1>
          <p className="lede">We act for two homes in one house chain. Both clients have agreed to share this much with it.</p>
          <ul className="homes">
            {records.map((record) => (
              <li key={record.home}>
                <Home address={record.home} className={`front front-${record.home.split(" ")[0]}`} />
                <div className="record">
                  <h2>{record.home}</h2>
                  {record.waiting_for && (
                    <p>
                      Waiting for <b>{record.waiting_for.item}</b>, from {record.waiting_for.from_conveyancer}, since{" "}
                      {longDate(record.waiting_for.since)}.
                    </p>
                  )}
                  {record.our_own_outstanding_work.length === 0 && <p>Nothing left for us to do before exchange.</p>}
                  <p className="source">Our record, updated {longDate(record.updated_on)}</p>
                  <AskButton question={`What is ${record.home} waiting for, from which conveyancer, and since when?`}>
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
