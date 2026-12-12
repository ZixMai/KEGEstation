import { type NextRequest, NextResponse } from "next/server";
import { getAuth } from "@/server/auth";
import { authOrigin } from "@/server/auth/config";

export async function proxy(request: NextRequest) {
	const session = await getAuth().api.getSession({ headers: request.headers });
	if (session?.user.role === "ADMIN") return NextResponse.next();

	const login = new URL("/login", authOrigin());
	login.searchParams.set("callbackUrl", request.nextUrl.pathname);
	return NextResponse.redirect(login);
}

export const config = { matcher: ["/admin/:path*"] };
