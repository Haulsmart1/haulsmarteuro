import { useEffect } from "react";
import { markNativeShellClient } from "../lib/native/shell.js";

export default function HaulSmartApp({ Component, pageProps }) {
  useEffect(() => {
    markNativeShellClient();
  }, []);
  return <Component {...pageProps} />;
}
