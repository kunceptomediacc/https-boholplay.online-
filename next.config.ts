import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async redirects() {
    return [{ source: '/pilot', destination: '/', permanent: true }];
  },
};

export default nextConfig;
