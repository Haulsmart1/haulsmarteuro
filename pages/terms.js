import Head from "next/head";
import Link from "next/link";

export default function TermsPage() {
  return (
    <main style={{ maxWidth: 800, margin: "2rem auto", padding: "2rem", background: "#fff", color: "#142238" }}>
      <Head>
        <title>User terms | HaulSmart</title>
      </Head>
      <h1>HaulSmart user terms</h1>
      <p>These terms cover accounts, the freight exchange, messenger and user-generated content on the HaulSmart website and apps, operated by Silver Lady Holdings Limited.</p>
      <h2>Accounts and prepaid access</h2>
      <p>Board access and posting are prepaid. Unpaid accounts cannot view live boards. Website payments are collected by Square. The mobile apps are free to download and do not sell digital goods.</p>
      <h2>User-generated content</h2>
      <p>Loads, vehicle offers, profiles, ratings, documents and messenger messages are user-generated. You must post accurate freight information and must not upload unlawful, misleading, harassing or infringing content.</p>
      <h2>Reporting and blocking</h2>
      <p>Use Report on a load, profile, vehicle offer or message to flag content. Use Block to stop seeing another account. Operations may remove content or suspend accounts that breach these terms. Contact <a href="mailto:accounts@silverlady.group">accounts@silverlady.group</a> for moderation appeals.</p>
      <h2>Acceptable use</h2>
      <p>Do not scrape the board, impersonate another carrier or forwarder, interfere with tracking, or attempt to access another customer’s workspace.</p>
      <h2>Account deletion</h2>
      <p>You may delete your account at any time from the app or the <Link href="/delete-account">delete account</Link> page.</p>
      <p><Link href="/privacy">Privacy policy</Link> · <Link href="/enquiry-terms">Enquiry terms</Link> · <Link href="/">Homepage</Link></p>
    </main>
  );
}
