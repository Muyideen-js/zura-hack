/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Everyone should use the main domain: the production Vercel address forwards every
  // path to www.zura.com.ng. Done here (in Vercel's routing) rather than in middleware,
  // so it doesn't run code on every request to the site.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'zura-hack.vercel.app' }],
        destination: 'https://www.zura.com.ng/:path*',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
