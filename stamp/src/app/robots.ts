import type { MetadataRoute } from "next";

/**
 * Public surfaces (landing, login, join pages) are crawlable; everything
 * personal or operational (wallet, dashboard, API) is not.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/join/*"],
        disallow: ["/wallet", "/dashboard", "/api"],
      },
    ],
  };
}
