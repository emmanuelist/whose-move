import { HomeDefs } from "@/components/home";
import { Street } from "@/components/street";
import { CONVEYANCERS, siteAddress } from "@/lib/conveyancers";
import "./street.css";

const asksItsClient = CONVEYANCERS.find((c) => c.shares === "with permission")!;

export default function MoverPage() {
  return (
    <>
      <HomeDefs />
      <Street clientPage={`${siteAddress(asksItsClient)}/client`} />
    </>
  );
}
