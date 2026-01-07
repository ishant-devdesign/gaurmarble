import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/admin/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
        ],
      },
    ];
  },
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.stockcake.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "cdn.msisurfaces.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "nakulinternational.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "primussurfaces.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img.freepik.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "tileswale.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "afbsvfbbbllhvtskrpus.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
