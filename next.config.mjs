/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers(){return [{source:'/(.*)',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'X-Frame-Options',value:'DENY'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'Permissions-Policy',value:'camera=(self), microphone=(), geolocation=(self)'}]}]},
  output: "standalone",
  reactStrictMode: true,
  trailingSlash: true,
  pageExtensions: ["js", "jsx", "ts", "tsx"],
};

export default nextConfig;
