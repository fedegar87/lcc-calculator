import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Keep the Node XLSX writer native. The optional S3 reader in unzipper
  // is never invoked by this export-only application.
  serverExternalPackages: ["exceljs"],
};

export default nextConfig;
