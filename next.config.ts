import type { NextConfig } from "next";

const nextConfig: NextConfig =
  process.env.ROTA_E2E === "1"
    ? {
        distDir: ".next/e2e",
        productionBrowserSourceMaps: true,
        experimental: { serverSourceMaps: true, cpus: 2 },
        // The E2E workflow runs typecheck separately with the normal tsconfig.
        typescript: {
          tsconfigPath: "tsconfig.e2e.json",
          ignoreBuildErrors: true,
        },
      }
    : {};

export default nextConfig;
