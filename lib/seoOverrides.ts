// Phase 3B (UYR plan, built 10 Dec 2026): search-snippet overrides from real Google data.
// Hermes drafts a new <title> / meta description for low-CTR pages, the admin approves on
// Telegram, and Hermes writes the approved text into lib/seo-overrides.json and pushes.
// Nothing changes on the live site while "enabled" is false (switched ON on 21 Dec).
// Only <title> and meta description are touched; Open Graph, canonical and page text stay as they are.
import type { Metadata } from "next";
import data from "./seo-overrides.json";

export interface SeoOverride {
  title?: string;
  description?: string;
  approvedAt?: string;
}

interface SeoOverrideFile {
  enabled: boolean;
  pages: Record<string, SeoOverride>;
}

const cfg = data as SeoOverrideFile;

const okTitle = (t?: string) => typeof t === "string" && t.trim().length >= 15 && t.trim().length <= 70;
const okDesc = (d?: string) => typeof d === "string" && d.trim().length >= 50 && d.trim().length <= 170;

/** The approved override for a path such as "/blog/my-post", or null when 3B is off or the entry is unusable. */
export function getSeoOverride(path: string): SeoOverride | null {
  if (!cfg.enabled || !cfg.pages) return null;
  const o = cfg.pages[path];
  if (!o) return null;
  const out: SeoOverride = {};
  if (okTitle(o.title)) out.title = o.title!.trim();
  if (okDesc(o.description)) out.description = o.description!.trim();
  return out.title || out.description ? out : null;
}

/** Returns the page metadata with the approved title/description swapped in (if any). */
export function withSeoOverride(path: string, meta: Metadata): Metadata {
  const o = getSeoOverride(path);
  if (!o) return meta;
  return {
    ...meta,
    ...(o.title ? { title: { absolute: o.title } } : {}),
    ...(o.description ? { description: o.description } : {}),
  };
}
