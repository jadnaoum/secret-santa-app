import { getMemberByToken } from "@/lib/db";

// A personal web-app manifest: when someone adds Secret Santa to their home
// screen, the icon opens *their* page (not "/", which knows nothing about them).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const member = await getMemberByToken(token);
  if (!member) return new Response("Not found", { status: 404 });

  return Response.json(
    {
      id: "/",
      name: "Secret Santa",
      short_name: "Secret Santa",
      description: "Your Secret Santa gift exchange",
      start_url: `/m/${token}`,
      scope: "/",
      display: "standalone",
      orientation: "portrait",
      background_color: "#0A1324",
      theme_color: "#0A1324",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
      ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json",
        "Cache-Control": "no-store",
      },
    }
  );
}
