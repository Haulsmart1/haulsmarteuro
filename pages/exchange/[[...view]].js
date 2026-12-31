import ExchangeApp from "@/components/exchange/ExchangeApp.js";
import { isNativeShellRequest } from "@/lib/native/shell.js";

export async function getServerSideProps({ req }) {
  return { props: { nativeShell: isNativeShellRequest(req) } };
}

export default function ExchangePage({ nativeShell = false }) {
  return <ExchangeApp nativeShell={nativeShell} />;
}
