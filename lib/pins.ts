import { blogPosts } from "./blogPosts";
import { jobRoles } from "./jobRoles";

// Pinterest auto-pins (UYR plan c6, 11 Dec 2026).
// Pinterest reads /pins.xml once a day and makes a Pin for every NEW item (Settings -> Bulk create Pins
// -> Auto-publish). Each item's picture is drawn by /pin-image/<key>.png (1000x1500, Pinterest's 2:3 size).
// New blog posts and role pages appear here by themselves, so Hermes-approved pages get pinned too.

export const SITE = "https://upgradeyourresume.com";

export interface Pin {
  key: string; // "blog-<slug>" | "role-<slug>" | "tool-<id>"
  kicker: string; // small line above the title on the image
  title: string;
  description: string;
  url: string;
  date: string; // YYYY-MM-DD
}

const TOOLS: Pin[] = [
  {
    key: "tool-ats",
    kicker: "Free tool",
    title: "Check your resume's ATS score in 30 seconds",
    description: "Paste a job description and see the missing keywords that make ATS software reject your resume. Free ATS resume checker for Indian job seekers.",
    url: `${SITE}/ats-resume-checker`,
    date: "2026-12-11",
  },
  {
    key: "tool-templates",
    kicker: "Free templates",
    title: "ATS-friendly resume templates (free PDF)",
    description: "Clean, one-column resume templates that ATS software can read. Fill in your details and download a PDF.",
    url: `${SITE}/templates`,
    date: "2026-12-11",
  },
  {
    key: "tool-writer",
    kicker: "AI tool",
    title: "Rewrite weak resume bullets with numbers",
    description: "The AI resume writer turns duty-style lines into achievement bullets with measurable impact.",
    url: `${SITE}/ai-resume-writer`,
    date: "2026-12-11",
  },
  {
    key: "tool-cover",
    kicker: "AI tool",
    title: "A cover letter for every job, in seconds",
    description: "Paste the job description and get a cover letter that matches it. Edit, copy and send.",
    url: `${SITE}/cover-letter-generator`,
    date: "2026-12-11",
  },
  {
    key: "tool-linkedin",
    kicker: "AI tool",
    title: "A LinkedIn headline recruiters search for",
    description: "Get a LinkedIn headline and About section built around the keywords recruiters search for.",
    url: `${SITE}/linkedin-optimizer`,
    date: "2026-12-11",
  },
];

export function allPins(): Pin[] {
  const blogs: Pin[] = blogPosts.map((p) => ({
    key: `blog-${p.slug}`,
    kicker: p.category || "Resume tips",
    title: p.title,
    description: p.description,
    url: `${SITE}/blog/${p.slug}`,
    date: p.publishDate,
  }));
  const roles: Pin[] = jobRoles.map((r) => ({
    key: `role-${r.slug}`,
    kicker: `${r.experienceLevel} · Resume guide`,
    title: `${r.roleName} resume: keywords, skills and examples`,
    description: r.shortDescription || r.metaDescription,
    url: `${SITE}/resume-for/${r.slug}`,
    date: r.lastUpdated || "2026-12-04",
  }));
  return [...TOOLS, ...blogs, ...roles].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function getPin(key: string): Pin | undefined {
  return allPins().find((p) => p.key === key);
}
