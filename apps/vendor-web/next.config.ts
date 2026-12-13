import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  agentRules: false,
  reactStrictMode: true,
  transpilePackages: ['@vt/ui'],
  async redirects() {
    return [
      {
        source: '/order',
        destination: '/orders',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
