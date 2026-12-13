import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  agentRules: false,
  reactStrictMode: true,
  transpilePackages: ['@vt/ui'],
};
export default nextConfig;
