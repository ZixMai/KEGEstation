import { getAuth } from "@/server/auth";
import { authOrigin } from "@/server/auth/config";

export async function GET(request: Request) {
	if (new URL(request.url).pathname !== "/api/auth/get-session") {
		return new Response(null, { status: 404 });
	}
	const origin = request.headers.get("origin");
	const site = request.headers.get("sec-fetch-site");
	if (
		(origin !== null && origin !== authOrigin()) ||
		(site && site !== "same-origin")
	) {
		return new Response(null, { status: 403 });
	}
	const response = await getAuth().handler(request);
	response.headers.set("Cache-Control", "private, no-store");
	response.headers.set("X-Content-Type-Options", "nosniff");
	return response;
}

export async function POST(request: Request) {
	const { pathname } = new URL(request.url);
	if (
		pathname !== "/api/auth/sign-in/kege" &&
		pathname !== "/api/auth/sign-out"
	) {
		return new Response(null, { status: 404 });
	}
	if (request.headers.get("origin") !== authOrigin()) {
		return new Response(null, { status: 403 });
	}
	return getAuth().handler(request);
}
