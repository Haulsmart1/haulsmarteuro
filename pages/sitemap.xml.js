const ROUTES = [
  "/",
  "/contact/",
  "/login/",
  "/register/",
  "/portal/",
  "/privacy/",
  "/terms/",
  "/delete-account/",
  "/enquiry-terms/",
  "/uk-european-loads/",
  "/operations/enquiries/",
  "/billing/",
  "/exchange/",
  "/exchange/dashboard/",
  "/exchange/loads/",
  "/exchange/create-freight/",
  "/exchange/vehicles/",
  "/exchange/orders/",
  "/exchange/tracking/",
  "/exchange/fleet/",
  "/exchange/contractors/",
  "/exchange/messenger/",
  "/exchange/intake/",
  "/exchange/compliance/",
  "/exchange/settings/",
];

export async function getServerSideProps({ res }) {
  const origin = "https://www.haulsmart-europe.com";
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${ROUTES.map((path) => `  <url><loc>${origin}${path === "/" ? "/" : path}</loc></url>`).join("\n")}
</urlset>`;
  res.setHeader("Content-Type", "application/xml");
  res.write(body);
  res.end();
  return { props: {} };
}

export default function Sitemap() {
  return null;
}
