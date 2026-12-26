import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fotos são comprimidas no navegador antes do envio; 4 MB cobre folga.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  eslint: { ignoreDuringBuilds: true },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
