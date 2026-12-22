import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@pride/db", "@pride/shared"],
  serverExternalPackages: ["pg", "nodemailer"],
  experimental: {
    serverActions: { bodySizeLimit: "25mb" },
  },
  // Pages d'aide déplacées d'un guide à l'autre : les anciennes adresses (favoris, liens dans des e-mails) restent valables.
  async redirects() {
    return [{ source: "/aide/dirigeants/paiements-mobile-money", destination: "/aide/finances/paiements-mobile-money", permanent: true }];
  },
};

export default nextConfig;
