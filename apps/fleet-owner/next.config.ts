import type { NextConfig } from 'next';

const aliases: Array<[string, string]> = [
  ['/transport_requests', '/transport-requests'],
  ['/transport_request_details', '/transport-requests'],
  ['/transport-request-details', '/transport-requests'],
  ['/transport_request', '/transport-requests'],
  ['/transport-request', '/transport-requests'],
  ['/assignments_details', '/assignments'],
  ['/assignment-detail', '/assignments'],
  ['/assignment', '/assignments'],
  ['/assignments/reassign', '/assignments'],
  ['/reassign', '/assignments'],
  ['/availability', '/vehicles/availability'],
  ['/vehicle-availability', '/vehicles/availability'],
  ['/driver', '/drivers'],
  ['/driver-detail', '/drivers'],
  ['/drivers/detail', '/drivers'],
  ['/subscriptions', '/subscription/billing'],
  ['/subscriptions/billing', '/subscription/billing'],
  ['/billing', '/subscription/billing'],
  ['/subscriptions/checkout', '/subscription/checkout'],
  ['/checkout', '/subscription/checkout'],
  ['/subscriptions/result', '/subscription/result'],
  ['/result', '/subscription/result'],
  ['/subscription/plan', '/subscription'],
  ['/subscriptions/plan', '/subscription'],
  ['/plan', '/subscription'],
];

const nextConfig: NextConfig = {
  transpilePackages: ['@vt/ui'],
  async redirects() {
    return aliases.map(([source, destination]) => ({
      source,
      destination,
      permanent: false,
    }));
  },
};

export default nextConfig;
