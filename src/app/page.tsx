import type { Metadata } from "next";
import { Navbar } from "@/components/navbar";
import { LandingContent } from "@/components/landing-sections";
import { getAuthenticatedUser } from "@/lib/security/session";
import { buildHomeStructuredData, getSiteUrl, SEO_DEFAULTS } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: SEO_DEFAULTS.titleDefault,
  description: SEO_DEFAULTS.description,
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage() {
  const user = await getAuthenticatedUser().catch(() => null);
  const structuredData = buildHomeStructuredData(getSiteUrl());

  return (
    <div className="min-h-screen">
      {structuredData.map((schemaObj, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schemaObj).replace(/</g, "\\u003c"),
          }}
        />
      ))}
      <Navbar variant="public" isAuthenticated={Boolean(user)} />
      <LandingContent />
    </div>
  );
}
