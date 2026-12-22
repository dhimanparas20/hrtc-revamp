import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <svg width="180" height="180" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0d6650" /><path d="M8 46 24 20l9 14 6-9 17 21z" fill="#fff" /><circle cx="46" cy="17" r="6" fill="#f0a92b" /></svg>, size);
}
