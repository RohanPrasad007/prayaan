import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  agentRules: false,
  reactStrictMode: true,
  transpilePackages: ['@vt/ui', '@vt/i18n'],
};
export default nextConfig;
