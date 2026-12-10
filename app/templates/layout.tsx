import type { Metadata } from "next";
import { withSeoOverride } from "../../lib/seoOverrides";

// /templates/page.tsx is a client component, so its SEO metadata lives here.
// Without this the page inherited the home page title and its canonical pointed to "/".
const baseMetadata: Metadata = {
  title: "Free ATS Resume Templates — Edit & Download as PDF",
  description:
    "Pick an ATS-friendly resume template. AI fills it from your existing resume, every field stays editable, and you download a clean PDF in minutes.",
  alternates: { canonical: "https://upgradeyourresume.com/templates" },
  openGraph: {
    title: "Free ATS Resume Templates — Edit & Download as PDF",
    description: "ATS-friendly resume templates. AI fills them from your resume; download as PDF.",
    url: "https://upgradeyourresume.com/templates",
    siteName: "Upgrade Your Resume",
    type: "website",
  },
};

export default function TemplatesLayout({ children }: { children: React.ReactNode }) {
  return children;
}

export const metadata: Metadata = withSeoOverride("/templates", baseMetadata);
