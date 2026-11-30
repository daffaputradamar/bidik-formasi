import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The verification harness (scripts/verify) runs its own instance beside `pnpm dev`, in its own folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  /* config options here */
};

export default nextConfig;
