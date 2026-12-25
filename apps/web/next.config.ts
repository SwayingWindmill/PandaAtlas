import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  typedRoutes: true,
  transpilePackages: ["@zhipanda/api-client", "@zhipanda/my-panda", "@zhipanda/world-map"],
};

export default nextConfig;
