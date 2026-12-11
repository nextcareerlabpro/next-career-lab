import { allPins, SITE } from "@/lib/pins";

// RSS feed for Pinterest auto-publish (UYR plan c6). Pinterest -> Settings -> Bulk create Pins ->
// Auto-publish -> paste https://upgradeyourresume.com/pins.xml and pick a board.

export const revalidate = 3600;

const x = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function GET() {
  const items = allPins()
    .map((p) => {
      const img = `${SITE}/pin-image/${encodeURIComponent(p.key)}.png`;
      const d = new Date(`${p.date}T09:00:00+05:30`);
      const pub = isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
      return `  <item>
    <title>${x(p.title)}</title>
    <link>${x(p.url)}</link>
    <guid isPermaLink="false">${x(p.key)}</guid>
    <pubDate>${pub}</pubDate>
    <description>${x(p.description)}</description>
    <enclosure url="${x(img)}" type="image/png" length="0"/>
    <media:content url="${x(img)}" medium="image" type="image/png" width="1000" height="1500"/>
  </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
  <title>Upgrade Your Resume</title>
  <link>${SITE}</link>
  <description>Resume tips, ATS guides, role-wise resume guides and free resume tools for Indian job seekers.</description>
  <language>en-in</language>
${items}
</channel>
</rss>`;
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
