import type { AuthConfig } from "convex/server";

const authConfig: AuthConfig = {
  providers: [
    {
      // Set CLERK_JWT_ISSUER_DOMAIN in your Convex Dashboard environment variables.
      // Example: https://your-instance.clerk.accounts.dev
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
};

export default authConfig;
