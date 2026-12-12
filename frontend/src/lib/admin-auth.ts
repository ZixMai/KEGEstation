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
	return path && /^\/admin\/(tasks|kims)(\/(new|[0-9]+))?$/.test(path)
		? path
		: "/admin/tasks";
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

async function readAccessToken() {
	const { data, error } = await authClient.getSession();
	if (error && error.status !== 401)
		throw new Error("Сервис входа временно недоступен.");
	if (!data?.session.accessToken) {
		window.location.replace(loginUrl());
		throw new Error("Сессия истекла.");
	}
	return data.session.accessToken;
}

// Share only concurrent reads so a later request always sees logout or role changes.
let pendingToken: Promise<string> | undefined;
export function getAccessToken() {
	if (typeof window === "undefined")
		throw new Error("Admin requests require a browser session");
	pendingToken ??= readAccessToken().finally(() => {
		pendingToken = undefined;
	});
	return pendingToken;
}
