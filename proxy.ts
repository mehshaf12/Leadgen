import { NextResponse } from "next/server";

import { auth } from "@/auth";

// Next.js 16 renamed the middleware.ts convention to proxy.ts (nodejs
// runtime only, no edge). The exported function itself is also renamed
// to `proxy`. Logic is unchanged from the old middleware.
export default auth((request) => {
  const { pathname } = request.nextUrl;
  const isAuthed = Boolean(request.auth?.user);

  const isAuthPage = pathname === "/login" || pathname === "/register";
  const isProtectedPage = pathname.startsWith("/dashboard");

  if (isProtectedPage && !isAuthed) {
    const loginUrl = new URL("/login", request.nextUrl.origin);
    if (request.nextUrl.searchParams.get("chat") === "1") loginUrl.searchParams.set("chat", "1");
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && isAuthed) {
    const dashboardUrl = new URL("/dashboard", request.nextUrl.origin);
    if (request.nextUrl.searchParams.get("chat") === "1") dashboardUrl.searchParams.set("chat", "1");
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/dashboard/:path*", "/login", "/register"],
};
