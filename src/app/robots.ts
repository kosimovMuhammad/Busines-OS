import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/marketing/site";

// App screens live behind sign-in and only render a loading state for crawlers.
const appSegments = [
  "dashboard", "ai", "automation", "calendar", "communications", "contacts", "contracts",
  "deals", "email", "files", "instagram", "inventory", "invoices", "profile", "reports",
  "search", "settings", "tasks", "telegram", "whatsapp", "welcome", "accept-invite", "forgot-password", "403",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", ...appSegments.map((s) => `/*/${s}`)],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
