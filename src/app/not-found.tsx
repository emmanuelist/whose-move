import { HomeDefs, StreetFront } from "@/components/home";
import { CHAIN } from "@/lib/chain";
import "./street.css";

export default function NotFound() {
  return (
    <>
      <HomeDefs />
      <main className="mover" data-s="1">
        <div className="sky" aria-hidden="true"><i className="town" /></div>
        <header>
          <strong className="mark">Whose Move</strong>
          <span className="sample">Sample homes and conveyancers</span>
        </header>
        <section className="hero">
          <h1>There’s no one at this address.</h1>
          <section className="sheet" aria-label="What to do next">
            <p className="lead">The page may have moved, or the link may have a mistake in it.</p>
            {/* A full page load, because each site here has its own front page. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <p className="src"><a href="/">Go to the front page</a></p>
          </section>
        </section>
        <ol className="street" aria-hidden="true">
          {CHAIN.map(({ home }) => <li key={home}><StreetFront address={home} /></li>)}
        </ol>
      </main>
    </>
  );
}
