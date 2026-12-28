/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: every page is plain HTML/CSS/JS in out/.
  // The exam engine runs entirely in the browser — no server runtime needed.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
