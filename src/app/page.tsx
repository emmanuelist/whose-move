import { HomeDefs } from "@/components/home";
import { Street } from "@/components/street";
import { CONVEYANCERS } from "@/lib/conveyancers";
import "./street.css";

export default function MoverPage() {
  return (
    <>
      <HomeDefs />
      <Street reachable={CONVEYANCERS.map((c) => c.name)} />
    </>
  );
}
