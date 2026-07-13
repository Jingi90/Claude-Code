import { NextResponse, type NextRequest } from "next/server";

/**
 * Optionaler Basic-Auth-Schutz fürs Dashboard (DASHBOARD_PASSWORD).
 * Der OAuth-Callback bleibt frei, damit Google-Redirects funktionieren.
 */
export function middleware(req: NextRequest) {
  const password = process.env.DASHBOARD_PASSWORD?.trim();
  if (!password) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/oauth/youtube/callback")) {
    return NextResponse.next();
  }

  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const [user, pass] = Buffer.from(header.slice(6), "base64")
      .toString()
      .split(":");
    if (user === "admin" && pass === password) return NextResponse.next();
  }
  return new NextResponse("Authentifizierung erforderlich", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="CardClip Studio"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
