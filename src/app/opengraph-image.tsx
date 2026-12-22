import { ImageResponse } from "next/og";

export const alt = "Pahadi Bus: HRTC timings, fares and live seat maps";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function ShareImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", position: "relative", background: "#0d6650", color: "#fff", padding: 80 }}>
      <svg width="1200" height="300" viewBox="0 0 1200 300" style={{ position: "absolute", left: 0, bottom: 0 }}>
        <path d="M0 210 190 70l130 100L500 20l190 170 130-90 160 110 120-80 100 70v100H0z" fill="#1b8067" />
        <path d="M0 260c180-60 340-40 560-10s420-50 640-10v60H0z" fill="#084a3a" />
      </svg>
      <svg width="120" height="120" viewBox="0 0 120 120" style={{ position: "absolute", right: 90, top: 80 }}><circle cx="60" cy="60" r="60" fill="#f0a92b" /></svg>
      <div style={{ fontSize: 44 }}>Pahadi Bus</div>
      <div style={{ fontSize: 88, marginTop: 28, lineHeight: 1.05, maxWidth: 820 }}>Find your bus through the hills</div>
      <div style={{ fontSize: 36, marginTop: 28 }}>HRTC timings, fares and live seat maps</div>
    </div>, size);
}
