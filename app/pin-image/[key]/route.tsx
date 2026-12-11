import { ImageResponse } from "next/og";
import { getPin } from "@/lib/pins";

// Pinterest pin picture, 1000x1500 (2:3). URL: /pin-image/<key>.png, key from lib/pins.ts.
// Only keys that exist in the pin list are drawn, so nobody can render their own text on our domain.

export async function GET(_req: Request, ctx: { params: Promise<{ key: string }> }) {
  const { key: raw } = await ctx.params;
  const pin = getPin(decodeURIComponent(raw).replace(/\.png$/i, ""));
  if (!pin) return new Response("Not found", { status: 404 });

  const title = pin.title.length > 90 ? pin.title.slice(0, 87) + "..." : pin.title;
  const titleSize = title.length > 60 ? 64 : title.length > 40 ? 74 : 84;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1000px",
          height: "1500px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(160deg, #064e3b 0%, #065f46 55%, #047857 100%)",
          padding: "90px 80px",
          fontFamily: "sans-serif",
          color: "white",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "22px" }}>
          <div
            style={{
              width: "84px",
              height: "84px",
              background: "#10b981",
              borderRadius: "20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "38px",
              fontWeight: 900,
            }}
          >
            UR
          </div>
          <div style={{ fontSize: "36px", fontWeight: 700, color: "#d1fae5" }}>Upgrade Your Resume</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "36px" }}>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              background: "rgba(255,255,255,0.15)",
              border: "2px solid rgba(255,255,255,0.3)",
              borderRadius: "100px",
              padding: "12px 30px",
              fontSize: "30px",
              color: "#a7f3d0",
              fontWeight: 600,
            }}
          >
            {pin.kicker}
          </div>
          <div style={{ fontSize: `${titleSize}px`, fontWeight: 800, lineHeight: 1.15 }}>{title}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "26px" }}>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              background: "#f97316",
              borderRadius: "16px",
              padding: "22px 40px",
              fontSize: "36px",
              fontWeight: 800,
            }}
          >
            Free ATS score in 30 sec
          </div>
          <div style={{ fontSize: "32px", color: "rgba(209,250,229,0.85)" }}>upgradeyourresume.com</div>
        </div>
      </div>
    ),
    { width: 1000, height: 1500, headers: { "Cache-Control": "public, max-age=86400" } }
  );
}
