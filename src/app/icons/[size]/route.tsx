import { ImageResponse } from "next/og";

export const dynamicParams = false;
export const generateStaticParams = () => ["192", "512", "badge"].map((size) => ({ size }));

export async function GET(_: Request, { params }: RouteContext<"/icons/[size]">) {
  const { size } = await params;
  const hills = "M8 46 24 20l9 14 6-9 17 21z";
  // Android draws the badge as a white shape on a clear background.
  if (size === "badge") return new ImageResponse(<svg width="96" height="96" viewBox="0 0 64 64"><path d={hills} fill="#fff" /></svg>, { width: 96, height: 96 });
  const n = Number(size);
  return new ImageResponse(
    <svg width={n} height={n} viewBox="0 0 64 64"><rect width="64" height="64" fill="#0d6650" /><path d={hills} fill="#fff" /><circle cx="46" cy="17" r="6" fill="#f0a92b" /></svg>, { width: n, height: n });
}
