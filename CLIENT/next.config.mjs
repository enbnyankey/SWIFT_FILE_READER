/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  // Hide the round "N" Next.js helper button in development (it never shows in the production build).
  devIndicators: false,
};

export default nextConfig;
