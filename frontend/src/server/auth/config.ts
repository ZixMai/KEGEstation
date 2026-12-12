import "server-only";
import { decodeJwt } from "jose";
import { z } from "zod";
import { env } from "@/env";

export const authOrigin = () => new URL(env.BETTER_AUTH_URL).origin;

export function backendUrl(path: string) {
	const base = env.KEGE_API_URL ?? env.NEXT_PUBLIC_API_URL;
	return new URL(path, base.endsWith("/") ? base : `${base}/`);
}

const tokenPair = z.object({
	userId: z.string().min(1),
	accessToken: z.string().min(1),
	refreshToken: z.string().min(1),
});

export const credentials = z.object({
	email: z.email().max(256),
	password: z.string().min(8).max(128),
});

const roleClaim =
	"http://schemas.microsoft.com/ws/2008/06/identity/claims/role";

// Only read claims from the configured backend's direct login/refresh response.
// The browser never supplies JWTs. The .NET API verifies their signatures.
export async function exchangeTokens(
	input: z.infer<typeof credentials> | { refreshToken: string; userId: string },
) {
	const refresh = "refreshToken" in input;
	const response = await fetch(
		backendUrl(refresh ? "auth/refresh" : "auth/login"),
		{
			method: "POST",
			cache: "no-store",
			redirect: "error",
			signal: AbortSignal.timeout(10_000),
			...(refresh
				? { headers: { Authorization: `Bearer ${input.refreshToken}` } }
				: {
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify(input),
					}),
		},
	);
	if ([400, 401, 403, 404].includes(response.status)) return null;
	if (!response.ok) throw new Error("Authentication service unavailable");

	const pair = tokenPair.parse(await response.json());
	const access = decodeJwt(pair.accessToken);
	const renewal = decodeJwt(pair.refreshToken);
	const roles = access[roleClaim] ?? access.role ?? access.roles;
	const isAdmin = Array.isArray(roles)
		? roles.includes("ADMIN")
		: roles === "ADMIN";
	const now = Date.now() / 1000;
	if (
		!isAdmin ||
		(refresh && input.userId !== pair.userId) ||
		access.UserId !== pair.userId ||
		renewal.UserId !== pair.userId ||
		access.TokenType !== "access" ||
		renewal.TokenType !== "refresh" ||
		!access.exp ||
		access.exp <= now ||
		!renewal.exp ||
		renewal.exp <= now
	)
		return null;

	return {
		...pair,
		accessTokenExpiresAt: new Date(access.exp * 1000),
		refreshTokenExpiresAt: new Date(renewal.exp * 1000),
	};
}
