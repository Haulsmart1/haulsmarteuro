import Head from "next/head";
import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main style={{ maxWidth: 800, margin: "2rem auto", padding: "2rem", background: "#fff", color: "#142238" }}>
      <Head>
        <title>Privacy policy | HaulSmart</title>
        <meta name="description" content="How Silver Lady Holdings Limited uses account, freight, location, document and payment information in HaulSmart." />
      </Head>
      <h1>Privacy policy</h1>
      <p>Silver Lady Holdings Limited operates HaulSmart, including the website at haulsmart-europe.com and the HaulSmart iOS and Android apps. Contact: <a href="mailto:accounts@silverlady.group">accounts@silverlady.group</a>.</p>
      <h2>Accounts</h2>
      <p>We collect the email address used to sign in, and any name or company details you add. Sign-in uses a one-time email link or code. Designated review accounts may use a password. Session tokens stay on your device until you sign out.</p>
      <h2>Freight exchange</h2>
      <p>Loads, vehicle offers, counter-offers, orders, messenger messages, contractor notes and workspace settings are stored so carriers and forwarders can work from the same board. Public loads are visible to other activated accounts in the selected region.</p>
      <h2>Location</h2>
      <p>Driver mode can send live GPS pings and ETA updates for an assigned load. Location is used only while you choose to share it for that transport. You can stop sending pings at any time.</p>
      <h2>Documents and camera</h2>
      <p>The apps and website can use the camera or photo library to capture CMR, POD, insurance, licence and dangerous-goods documents. Images are used to attach evidence to a job or to extract compliance fields. We do not sell document images.</p>
      <h2>Payments</h2>
      <p>Prepaid onboarding, carrier vehicle months and forwarder load credits are collected on the website through Square. The mobile apps do not take payment and do not open Square checkout. We store payment status, credit balances and Square payment references needed to recognise an activated account. Card numbers are handled by Square, not stored by HaulSmart.</p>
      <h2>Notifications</h2>
      <p>If you enable alerts, we store a device push token and your notification preferences so matching loads, offers and delivery updates can be delivered.</p>
      <h2>Moderation</h2>
      <p>You can report a load, profile, vehicle offer or message, and you can block another account. Reports are reviewed by operations. Blocked accounts are hidden from your board and messenger.</p>
      <h2>Freight enquiries</h2>
      <p>Contact and shipment details submitted on the enquiry form are used to assess the enquiry and allow operations to respond. Provide only the personal information needed for that purpose.</p>
      <h2>Retention and deletion</h2>
      <p>You can delete your account in the app, from the exchange settings, or on the <Link href="/delete-account">delete account</Link> page. Deletion removes sign-in access and account workspace data. Some payment records may be kept where UK tax or accounting law requires it. Ask us to access, correct or export your information using the contact address above.</p>
      <h2>Processors</h2>
      <p>We use hosting, authentication, email delivery and Square for website payments. Those providers process data only to run HaulSmart.</p>
      <p><Link href="/terms">User terms</Link> · <Link href="/delete-account">Delete account</Link> · <Link href="/">Homepage</Link></p>
    </main>
  );
}
