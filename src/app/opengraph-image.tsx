import { ImageResponse } from "next/og";

export const alt = "Kya Hua? — the match, explained for the friend on the couch";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The link preview people see when the app is shared on WhatsApp.
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#0f2a20", color: "#efe6cf" }}>
        <div style={{ fontSize: 150, fontWeight: 700, color: "#ffb627", letterSpacing: -4 }}>Kya Hua?</div>
        <div style={{ fontSize: 44, marginTop: 8, maxWidth: 900, lineHeight: 1.25 }}>The match, explained for the friend on the couch.</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 56, width: 900 }}>
          <div style={{ fontSize: 34, marginRight: 24 }}>India 73%</div>
          <div style={{ flex: 1, height: 16, borderRadius: 8, background: "#efe6cf", display: "flex", position: "relative" }}>
            <div style={{ position: "absolute", left: 140, top: -10, width: 22, height: 36, borderRadius: 4, background: "#ffb627", border: "4px solid #0f2a20" }} />
          </div>
          <div style={{ fontSize: 34, marginLeft: 24, color: "#b9cdbf" }}>27%</div>
        </div>
        <div style={{ fontSize: 30, marginTop: 40, color: "#b9cdbf" }}>In English, Hindi, Marathi and Hinglish</div>
      </div>
    ),
    size,
  );
}
