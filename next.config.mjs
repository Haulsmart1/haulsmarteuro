/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
        ],
      },
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
      {
        source: "/.well-known/assetlinks.json",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
    ];
  },
  async rewrites() {
    return [
      { source: "/.well-known/apple-app-site-association", destination: "/api/well-known/apple-app-site-association" },
      { source: "/.well-known/assetlinks.json", destination: "/api/well-known/assetlinks" },
    ];
  },
  output: "standalone",
  reactStrictMode: true,
  trailingSlash: true,
  pageExtensions: ["js", "jsx", "ts", "tsx"],
};

export default nextConfig;
