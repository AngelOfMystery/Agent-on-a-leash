import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dashboard assistant reads the shared guideline file at runtime; ship it with the route.
  outputFileTracingIncludes: { "/api/agent/chat": ["./maya_king_agent_guidelines.md"] },
};

export default nextConfig;
