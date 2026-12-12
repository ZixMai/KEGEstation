import { createAuthClient } from "better-auth/client";
import { customSessionClient } from "better-auth/client/plugins";
import type { getAuth } from "@/server/auth";

const authClient = createAuthClient({
	plugins: [customSessionClient<ReturnType<typeof getAuth>>()],
	fetchOptions: {
		cache: "no-store",
		redirect: "error",
		credentials: "same-origin",
	},
});

export function adminPath(path: string | null) {
	if (path && /^\/admin\/kims\/[1-9]\d*\/(edit|results)$/.test(path))
		return path;
	if (path && /^\/admin\/(tasks|kims)(\/(new|[0-9]+))?$/.test(path))
		return path;
	return "/admin/tasks";
}

export async function signIn(email: string, password: string) {
	return fetch("/api/auth/sign-in/kege", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ email, password }),
		redirect: "error",
	});
}

export async function signOut(destination = "/") {
	const { error } = await authClient.signOut();
	if (error) throw new Error("Sign out failed");
	window.location.replace(destination);
}

export function loginUrl() {
	const path = adminPath(window.location.pathname);
	return `/login?callbackUrl=${encodeURIComponent(path)}`;
}

async function readAdminSession(rejectedVersion?: number) {
	const { data, error } = await authClient.getSession({
		fetchOptions: {
			headers:
				rejectedVersion === undefined
					? {}
					: { "X-KEGE-Rejected-Token-Version": String(rejectedVersion) },
		},
	});
	if (error && error.status !== 401)
		throw new Error("Сервис входа временно недоступен.");
	if (!data?.session.accessToken) {
		window.location.replace(loginUrl());
		throw new Error("Сессия истекла.");
	}
	return {
		userId: data.user.id,
		accessToken: data.session.accessToken,
		tokenUpdatedAt: data.session.tokenUpdatedAt,
	};
}

// Share only concurrent reads so a later request always sees logout or role changes.
let pendingSession: ReturnType<typeof readAdminSession> | undefined;
export async function getAdminSession(rejectedVersion?: number) {
	if (typeof window === "undefined")
		throw new Error("Admin requests require a browser session");
	if (pendingSession && rejectedVersion !== undefined) {
		const current = await pendingSession;
		if (current.tokenUpdatedAt !== rejectedVersion) return current;
	}
	pendingSession ??= readAdminSession(rejectedVersion).finally(() => {
		pendingSession = undefined;
	});
	return pendingSession;
}
