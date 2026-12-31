/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keeps pass-template/ in the serverless bundle on Vercel.
  // Without this, pass generation works locally but 500s in production.
  outputFileTracingIncludes: {
    "/api/pass/**": ["./pass-template/**"],
  },
};

export default nextConfig;
