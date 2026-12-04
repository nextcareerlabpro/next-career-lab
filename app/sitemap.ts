import { MetadataRoute } from "next";
import { blogPosts } from "../lib/blogPosts";
import { jobRoles } from "../lib/jobRoles";

// lastModified must be the date a page's content REALLY changed.
// Using new Date() on every build told Google "everything changed today" on each deploy,
// so Google learns to ignore our lastmod. Update the date here when you change a page.
const PAGE_UPDATED: Record<string, string> = {
  "": "2026-12-04",
  "/ats-resume-checker": "2026-12-04",
  "/ai-resume-writer": "2026-12-04",
  "/cover-letter-generator": "2026-12-04",
  "/linkedin-optimizer": "2026-12-04",
  "/templates": "2026-12-04",
  "/blog": "2026-12-04",
  "/resume-for": "2026-12-04",
};
const ROLES_DEFAULT_UPDATED = "2026-12-04";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://upgradeyourresume.com";

  const blogEntries: MetadataRoute.Sitemap = blogPosts.map((post) => ({
    url: `${base}/blog/${post.slug}`,
    lastModified: new Date(post.publishDate),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const roleEntries: MetadataRoute.Sitemap = jobRoles.map((role) => ({
    url: `${base}/resume-for/${role.slug}`,
    lastModified: new Date(role.lastUpdated ?? ROLES_DEFAULT_UPDATED),
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const page = (
    path: string,
    changeFrequency: "daily" | "weekly" | "monthly",
    priority: number
  ): MetadataRoute.Sitemap[number] => ({
    url: `${base}${path}`,
    lastModified: new Date(PAGE_UPDATED[path]),
    changeFrequency,
    priority,
  });

  return [
    page("", "weekly", 1.0),
    page("/ats-resume-checker", "weekly", 0.9),
    page("/ai-resume-writer", "weekly", 0.9),
    page("/cover-letter-generator", "weekly", 0.9),
    page("/linkedin-optimizer", "weekly", 0.9),
    page("/templates", "monthly", 0.8),
    page("/blog", "daily", 0.8),
    page("/resume-for", "weekly", 0.9),
    ...roleEntries,
    ...blogEntries,
  ];
}
