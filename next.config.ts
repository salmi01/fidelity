import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  distDir: process.env.ISOLATED_BUILD === "1" ? ".next-qa" : ".next",
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      ],
    }, {
      source: "/:area(admin|api/admin|card)/:path*",
      headers: [
        { key: "Cache-Control", value: "private, no-store" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
      ],
    }, {
      // Le POST de formulaire Wallet doit conserver Origin sans transmettre de référent externe.
      source: "/card/:path*",
      headers: [{ key: "Referrer-Policy", value: "same-origin" }],
    }];
  },
};

export default config;
