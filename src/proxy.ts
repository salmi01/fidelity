import { clerkMiddleware } from "@clerk/nextjs/server";
import { runtimeSettings } from "./server/env";

export default clerkMiddleware(() => {}, () => {
  const settings = runtimeSettings();
  return {
    authorizedParties: [settings.APP_ORIGIN],
    jwtKey: settings.CLERK_JWT_KEY?.replaceAll("\\n", "\n") || undefined,
    signInUrl: "/sign-in",
    signUpUrl: "/sign-up",
  };
});

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/app/:path*", "/api/merchants/:path*", "/api/invitations/:path*", "/sign-in", "/sign-up"],
};
