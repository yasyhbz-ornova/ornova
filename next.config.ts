import type { NextConfig } from "next";

// Keep immutable assets off the custom-domain connection that stalls on HTTP/2.
const galleryAssetOrigin = process.env.VERCEL_ENV === "production" ? "https://ornova-web.vercel.app" : "";

const nextConfig: NextConfig = {
  assetPrefix: galleryAssetOrigin || undefined,
  env: { NEXT_PUBLIC_ORNOVA_GALLERY_ASSET_ORIGIN: galleryAssetOrigin },
  distDir: process.env.ORNOVA_PREVIEW === "1" ? ".next-ornova-gallery-preview" : ".next",
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
