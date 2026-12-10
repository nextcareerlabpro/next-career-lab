// Internal links engine (UYR plan c5, 10 Dec 2026).
// Picks the most related blog posts, role guides and tools for a page by word overlap,
// at build time. New Hermes blog posts and role pages are linked automatically: no manual lists.
import { blogPosts } from "./blogPosts";
import { jobRoles } from "./jobRoles";

export interface LinkItem {
  href: string;
  title: string;
  kind: "blog" | "role" | "tool";
  meta?: string;
}

const STOP = new Set(
  ("a an and are as at be by for from how i in is it its of on or that the this to with your you " +
    "what why when who will can do does not no yes more most best top guide 2025 2026 free get make " +
    "resume resumes cv job jobs india indian tips tip way ways step steps").split(" "),
);

function tokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of text.toLowerCase().split(/[^a-z0-9+#]+/)) {
    if (w.length < 2 || STOP.has(w)) continue;
    out.add(w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w);
  }
  return out;
}

interface Node extends LinkItem {
  toks: Set<string>;
  category: string;
}

const TOOLS: { href: string; title: string; kw: string }[] = [
  { href: "/ats-resume-checker", title: "Free ATS Resume Checker", kw: "ats score scan check keyword match filter parse applicant tracking system" },
  { href: "/ai-resume-writer", title: "AI Resume Writer", kw: "rewrite bullet summary write achievement action verb quantify ai writer" },
  { href: "/cover-letter-generator", title: "AI Cover Letter Generator", kw: "cover letter application email hiring manager" },
  { href: "/linkedin-optimizer", title: "LinkedIn Profile Optimizer", kw: "linkedin profile headline about recruiter search network" },
  { href: "/templates", title: "Free ATS Resume Templates", kw: "template format layout design pdf fresher one page" },
];

let cache: Node[] | null = null;

function nodes(): Node[] {
  if (cache) return cache;
  const out: Node[] = [];
  for (const p of blogPosts) {
    const heads = p.sections.map((s) => s.heading ?? "").join(" ");
    out.push({
      href: `/blog/${p.slug}`,
      title: p.title,
      kind: "blog",
      meta: `${p.category} · ${p.readTime} min read`,
      category: p.category,
      toks: tokens(`${p.title} ${p.title} ${p.description} ${p.category} ${heads}`),
    });
  }
  for (const r of jobRoles) {
    out.push({
      href: `/resume-for/${r.slug}`,
      title: `${r.roleName} Resume Guide`,
      kind: "role",
      meta: r.category,
      category: r.category,
      toks: tokens(`${r.roleName} ${r.roleName} ${r.category} ${r.targetKeywords.join(" ")} ${r.hardSkills.slice(0, 8).join(" ")}`),
    });
  }
  for (const t of TOOLS) {
    out.push({ href: t.href, title: t.title, kind: "tool", category: "tool", toks: tokens(`${t.title} ${t.kw}`) });
  }
  cache = out;
  return out;
}

function score(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let common = 0;
  for (const w of a) if (b.has(w)) common++;
  return common / Math.sqrt(a.size * b.size);
}

export interface RelatedOptions {
  blog?: number;
  role?: number;
  tool?: number;
  category?: string;
}

/**
 * Related links for the page at `fromHref`, described by `text` (title, keywords, headings…).
 * Results are deterministic; when nothing overlaps, the first items of that kind fill the slots.
 */
export function relatedLinks(fromHref: string, text: string, opts: RelatedOptions = {}) {
  const want = { blog: opts.blog ?? 0, role: opts.role ?? 0, tool: opts.tool ?? 0 };
  const q = tokens(text);
  const pick = (kind: LinkItem["kind"], n: number): LinkItem[] => {
    if (n <= 0) return [];
    const pool = nodes().filter((x) => x.kind === kind && x.href !== fromHref);
    const ranked = pool
      .map((x, i) => ({ x, i, s: score(q, x.toks) + (opts.category && x.category === opts.category ? 0.05 : 0) }))
      .sort((a, b) => b.s - a.s || a.i - b.i);
    return ranked.slice(0, n).map(({ x }) => ({ href: x.href, title: x.title, kind: x.kind, meta: x.meta }));
  };
  return { blog: pick("blog", want.blog), role: pick("role", want.role), tool: pick("tool", want.tool) };
}
