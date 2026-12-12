import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { APIError, createAuthEndpoint } from "better-auth/api";
import {
	deleteSessionCookie,
	getAccountCookie,
	setAccountCookie,
	setSessionCookie,
} from "better-auth/cookies";
import { betterAuth } from "better-auth/minimal";
import { customSession } from "better-auth/plugins/custom-session";
import { env } from "@/env";
import { authOrigin, credentials, exchangeTokens } from "./config";

const sessionLifetime = 24 * 60 * 60;

const signIn = createAuthEndpoint(
	"/sign-in/kege",
	{ method: "POST", body: credentials, requireHeaders: true },
	async (ctx) => {
		const tokens = await exchangeTokens(ctx.body).catch(() => {
			throw new APIError("BAD_GATEWAY");
		});
		if (!tokens) throw new APIError("UNAUTHORIZED");

		const now = new Date();
		const id = randomUUID();
		const user = {
			id: tokens.userId,
			email: ctx.body.email,
			emailVerified: false,
			name: ctx.body.email,
			role: "ADMIN",
			createdAt: now,
			updatedAt: now,
		};
		// Stateless session. Never persist credentials or create a second user database.
		await setAccountCookie(ctx, {
			id,
			providerId: "kege",
			accountId: tokens.userId,
			createdAt: now,
			updatedAt: now,
			...tokens,
		});
		await setSessionCookie(
			ctx,
			{
				user,
				session: {
					id,
					userId: user.id,
					token: randomBytes(32).toString("base64url"),
					createdAt: now,
					updatedAt: now,
					expiresAt: new Date(
						Math.min(
							tokens.refreshTokenExpiresAt.getTime(),
							now.getTime() + sessionLifetime * 1000,
						),
					),
				},
			},
			false,
		);
		return ctx.json({ success: true });
	},
);

const userOptions = {
	user: { additionalFields: { role: { type: "string", input: false } } },
} as const;

const kegeSession = customSession(async ({ user, session }, ctx) => {
	// Expose only the API access token, never the session secret or refresh token.
	const result = (accessToken: string | null, tokenUpdatedAt?: number) => ({
		user: { id: user.id, role: user.role },
		session: { expiresAt: session.expiresAt, accessToken, tokenUpdatedAt },
	});
	// The page guard calls auth.api.getSession with headers only, outside /api.
	if (!ctx.request) return result(null);

	const account = await getAccountCookie(ctx);
	if (
		user.role !== "ADMIN" ||
		account?.providerId !== "kege" ||
		account.id !== session.id ||
		account.userId !== user.id ||
		!account.accessToken ||
		!account.refreshToken ||
		!account.accessTokenExpiresAt
	) {
		deleteSessionCookie(ctx);
		throw new APIError("UNAUTHORIZED");
	}
	// A delayed 401 may refer to a token another request has already replaced.
	const updatedAt = new Date(account.updatedAt).getTime();
	const rejectedAt = ctx.request.headers.get("X-KEGE-Rejected-Token-Version");
	if (
		rejectedAt !== String(updatedAt) &&
		new Date(account.accessTokenExpiresAt).getTime() > Date.now() + 30_000
	) {
		return result(account.accessToken, updatedAt);
	}

	const tokens = await exchangeTokens({
		userId: user.id,
		refreshToken: account.refreshToken,
	}).catch(() => {
		throw new APIError("BAD_GATEWAY");
	});
	if (!tokens) {
		deleteSessionCookie(ctx);
		throw new APIError("UNAUTHORIZED");
	}
	const refreshedAt = new Date();
	await setAccountCookie(ctx, {
		...account,
		...tokens,
		updatedAt: refreshedAt,
	});
	return result(tokens.accessToken, refreshedAt.getTime());
}, userOptions);

function createAuth() {
	return betterAuth({
		baseURL: authOrigin(),
		secret: env.BETTER_AUTH_SECRET,
		telemetry: { enabled: false },
		advanced: {
			ipAddress: { ipAddressHeaders: ["x-real-ip"] },
			cookies: { account_data: { attributes: { path: "/api" } } },
		},
		rateLimit: {
			enabled: true,
			customRules: { "/sign-in/kege": { window: 60, max: 10 } },
		},
		...userOptions,
		session: {
			expiresIn: sessionLifetime,
			cookieCache: {
				enabled: true,
				strategy: "jwe",
				maxAge: sessionLifetime,
				refreshCache: false,
			},
		},
		account: { storeAccountCookie: true },
		plugins: [{ id: "kege", endpoints: { signInKege: signIn } }, kegeSession],
	});
}

// Initialize at request time so a Docker build does not need production secrets.
let auth: ReturnType<typeof createAuth> | undefined;
export function getAuth() {
	auth ??= createAuth();
	return auth;
}
