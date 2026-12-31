export default function handler(req, res) {
  const fingerprints = String(process.env.ANDROID_APP_LINK_SHA256 || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.status(200).json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: "com.silverlady.haulsmart",
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ]);
}
