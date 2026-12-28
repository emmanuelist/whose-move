import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientSeat } from "@/components/client-seat";
import { Home, HomeDefs } from "@/components/home";
import { CONVEYANCERS, findConveyancer } from "@/lib/conveyancers";
import "../conveyancer.css";

export const metadata: Metadata = { title: "The client’s page, a sample" };

export const generateStaticParams = () =>
  CONVEYANCERS.filter((c) => c.shares === "with permission").map(({ slug }) => ({ firm: slug }));

/** Where a conveyancer's client says yes or no to sharing one fact. */
export default async function ClientPage({ params }: PageProps<"/firms/[firm]/client">) {
  const conveyancer = findConveyancer((await params).firm);
  if (conveyancer?.shares !== "with permission") notFound();
  const [home] = conveyancer.homes;
  return (
    <div className="conveyancer client" data-firm={conveyancer.slug}>
      <HomeDefs />
      <header>
        <strong>{conveyancer.name}</strong>
        <span>Sample client’s page</span>
      </header>
      <main>
        <Home address={home} className={`front front-${home.split(" ")[0]}`} />
        <ClientSeat conveyancer={conveyancer.name} home={home} />
      </main>
    </div>
  );
}
