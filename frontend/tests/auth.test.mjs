// Run against a standalone Next.js build and an isolated, local API fixture.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { decodeJwt, SignJWT } from "jose";

async function listen(server) {
	server.listen(0, "127.0.0.1");
	await once(server, "listening");
	return server.address().port;
}

test("admin login, protected requests, refresh and logout", async (t) => {
	const key = randomBytes(32);
	const resultsPath = "/admin/kims/42/results";
	const editPath = "/admin/kims/42/edit";
	const kimTasks = [{ id: 8, number: 26, text: "Задание", key: "1 2" }];
	let savedKim;
	const results = [
		{ userId: 1, result: 0, metadata: null },
		{
			userId: 2,
			result: 1,
			metadata: {
				primaryScore: 2,
				secondaryScore: 14,
				tasks: [{ id: 8, number: 26, answer: "1 2", key: "1 2", score: 2 }],
			},
		},
	];
	let role = "ADMIN";
	let lifetime = 1800;
	let accessToken;
	let refreshToken;
	let refreshes = 0;
	let refreshUnavailable = false;
	let denyAccess = false;
	let forbidden = false;
	let rejectedRequests = 0;
	let lastUpload;
	let taskRequests = 0;
	const issue = (TokenType, seconds) =>
		new SignJWT({
			TokenType,
			UserId: "7",
			...(TokenType === "access" && {
				"http://schemas.microsoft.com/ws/2008/06/identity/claims/role": role,
			}),
		})
			.setProtectedHeader({ alg: "HS256" })
			.setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
			.setJti(crypto.randomUUID())
			.sign(key);

	const api = createServer(async (req, res) => {
		const chunks = [];
		for await (const chunk of req) chunks.push(chunk);
		const body = Buffer.concat(chunks).toString();
		res.setHeader("Content-Type", "application/json");
		if (
			req.url === "/api/v1/auth/login" ||
			req.url === "/api/v1/auth/refresh"
		) {
			if (req.url.endsWith("/refresh")) {
				if (refreshUnavailable) return res.writeHead(503).end();
				if (req.headers.authorization !== `Bearer ${refreshToken}`)
					return res.writeHead(401).end();
				refreshes++;
			} else if (JSON.parse(body).password !== "fixture-password-1") {
				return res.writeHead(401).end();
			}
			accessToken = await issue("access", lifetime);
			refreshToken = await issue("refresh", 86400);
			return res.end(
				JSON.stringify({ userId: "7", accessToken, refreshToken }),
			);
		}
		if (req.url === "/api/v1/kim/getAll") {
			return res.end(
				JSON.stringify({ authenticated: !!req.headers.authorization }),
			);
		}
		if (
			req.headers.cookie ||
			denyAccess ||
			!accessToken ||
			req.headers.authorization !== `Bearer ${accessToken}`
		) {
			rejectedRequests++;
			return res.writeHead(401).end();
		}
		if (forbidden) return res.writeHead(403).end();
		if (req.method === "GET" && req.url === "/api/v1/kim/getTasks?kimId=42") {
			return res.end(JSON.stringify({ tasks: kimTasks }));
		}
		if (req.method === "PUT" && req.url === "/api/v1/kim/update/42") {
			savedKim = JSON.parse(body);
			return res.writeHead(204).end();
		}
		if (req.method === "GET" && req.url === "/api/v1/kim/getResults?kimId=42") {
			return res.end(JSON.stringify({ results }));
		}
		if (req.url === "/api/v1/tasks/getAllTasks") {
			taskRequests++;
			return res.end("[]");
		}
		if (req.url === "/api/v1/attachments/createFile") {
			lastUpload = { body, type: req.headers["content-type"] };
			return res.writeHead(204).end();
		}
		return res.writeHead(404).end();
	});
	const apiPort = await listen(api);
	t.after(() => api.close());
	const probe = createServer();
	const port = await listen(probe);
	await new Promise((resolve) => probe.close(resolve));
	const origin = `http://127.0.0.1:${port}`;
	const app = spawn(process.execPath, [".next/standalone/server.js"], {
		env: {
			...process.env,
			HOSTNAME: "127.0.0.1",
			PORT: String(port),
			BETTER_AUTH_SECRET: randomBytes(48).toString("base64url"),
			BETTER_AUTH_URL: origin,
			NEXT_PUBLIC_API_URL: `http://127.0.0.1:${apiPort}/api/v1/`,
			KEGE_API_URL: `http://127.0.0.1:${apiPort}/api/v1/`,
			NEXT_TELEMETRY_DISABLED: "1",
		},
		stdio: ["ignore", "ignore", "inherit"],
	});
	t.after(() => app.kill("SIGTERM"));

	const jar = new Map();
	const nativeFetch = globalThis.fetch;
	async function request(path, options = {}) {
		const headers = new Headers(options.headers);
		if (!headers.has("Origin") && options.method) headers.set("Origin", origin);
		headers.set("X-Real-IP", "127.0.0.1");
		headers.set(
			"Cookie",
			[...jar]
				.filter(
					([name]) =>
						!name.includes("account_data") || path.startsWith("/api/"),
				)
				.map(([name, value]) => `${name}=${value}`)
				.join("; "),
		);
		const response = await nativeFetch(origin + path, {
			...options,
			headers,
			redirect: "manual",
			signal: AbortSignal.timeout(6000),
		});
		for (const line of response.headers.getSetCookie()) {
			const [pair] = line.split(";");
			const [name, value] = pair.split("=");
			if (value) jar.set(name, value);
			else jar.delete(name);
		}
		return response;
	}
	const post = (path, data, from = origin) =>
		request(path, {
			method: "POST",
			headers: { Origin: from, "Content-Type": "application/json" },
			body: JSON.stringify(data),
		});
	const login = (password = "fixture-password-1") =>
		post("/api/auth/sign-in/kege", { email: "admin@example.test", password });
	const sessionPath = "/api/auth/get-session";
	for (let i = 0; i < 80; i++) {
		try {
			await request("/login");
			break;
		} catch (e) {
			if (i === 79 || app.exitCode !== null) throw e;
			await wait(100);
		}
	}
	const anonymous = await request("/admin/tasks");
	assert.equal(anonymous.status, 307);
	const redirect = new URL(anonymous.headers.get("location"), origin);
	assert.equal(redirect.pathname, "/login");
	assert.equal(redirect.searchParams.get("callbackUrl"), "/admin/tasks");
	for (const path of [resultsPath, editPath]) {
		const response = await request(path);
		assert.equal(response.status, 307);
		assert.equal(
			new URL(response.headers.get("location"), origin).searchParams.get(
				"callbackUrl",
			),
			path,
		);
	}
	assert.equal(await (await request(sessionPath)).json(), null);
	assert.equal((await request("/api/admin/tasks/getAllTasks")).status, 404);
	assert.equal(
		(await post("/api/auth/sign-in/kege", {}, "https://other.invalid")).status,
		403,
	);
	assert.equal((await login("wrong-password-2")).status, 401);
	role = "STUDENT";
	assert.equal((await login()).status, 401);
	assert.equal(jar.size, 0);

	role = "ADMIN";
	lifetime = 4;
	const start = await login();
	assert.equal(start.status, 200);
	assert.deepEqual(await start.json(), { success: true });
	assert.ok(jar.size >= 3);
	for (const line of start.headers.getSetCookie()) {
		assert.match(line, /HttpOnly/i);
		assert.match(line, /SameSite=Lax/i);
		assert.ok(!line.includes(accessToken) && !line.includes(refreshToken));
	}
	assert.equal((await request("/admin/tasks")).status, 200);
	assert.equal(refreshes, 0);
	assert.equal(
		(
			await request(sessionPath, {
				headers: { Origin: "https://other.invalid" },
			})
		).status,
		403,
	);
	assert.equal(
		(
			await request(sessionPath, {
				headers: { "Sec-Fetch-Site": "cross-site" },
			})
		).status,
		403,
	);
	assert.equal((await request("/api/auth/list-sessions")).status, 404);
	lifetime = 1800;
	refreshUnavailable = true;
	assert.equal((await request(sessionPath)).status, 502);
	assert.ok(jar.size >= 3);

	// Run the actual Better Auth client and Axios interceptors with a browser cookie jar.
	const redirects = [];
	let sessionReads = 0;
	const apiUrl = `http://127.0.0.1:${apiPort}/api/v1/`;
	process.env.NEXT_PUBLIC_API_URL = apiUrl;
	process.env.BETTER_AUTH_URL = origin;
	globalThis.window = {
		location: {
			origin,
			pathname: "/admin/tasks",
			replace: (url) => redirects.push(url),
		},
	};
	t.after(() => {
		delete globalThis.window;
	});
	t.mock.method(globalThis, "fetch", async (input, options) => {
		const url = new URL(input, origin);
		assert.equal(url.origin, origin);
		if (url.pathname === sessionPath) sessionReads++;
		return request(url.pathname, options);
	});
	const alias = registerHooks({
		resolve(specifier, context, next) {
			if (specifier.startsWith("@/"))
				return next(
					new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href,
					context,
				);
			return next(specifier, context);
		},
	});
	t.after(() => alias.deregister());
	const { apiClient, adminClient } = await import("../src/lib/axios.ts");
	const { adminPath } = await import("../src/lib/admin-auth.ts");
	const { getKimResults, getKimTasks, updateKim } = await import(
		"../src/api/kim/index.ts"
	);
	assert.equal(adminPath(editPath), editPath);
	assert.equal(adminPath("/admin/kims/new/edit"), "/admin/tasks");
	assert.equal(adminPath("/admin/kims/0/edit"), "/admin/tasks");
	assert.equal(adminPath(resultsPath), resultsPath);
	assert.equal(adminPath("/admin/kims/new/results"), "/admin/tasks");
	assert.equal(adminPath("/admin/tasks/42/results"), "/admin/tasks");
	const tasks = () => adminClient.get("tasks/getAllTasks");
	assert.equal(adminClient.defaults.baseURL, apiUrl);
	assert.equal((await apiClient.get("kim/getAll")).data.authenticated, false);
	await assert.rejects(
		adminClient.get(`${origin}/login`),
		/Unexpected admin API origin/,
	);
	assert.equal(sessionReads, 0);
	await assert.rejects(tasks(), /временно недоступен/);
	assert.equal(redirects.length, 0);
	assert.equal(taskRequests, 0);
	refreshUnavailable = false;
	const oldAccess = accessToken;
	const oldRefresh = refreshToken;
	// Simulate resuming a tab after the access token has expired.
	const expiredAt = decodeJwt(oldAccess).exp * 1000;
	if (Date.now() < expiredAt) await wait(expiredAt - Date.now() + 10);
	const readsBefore = sessionReads;
	await Promise.all([tasks(), tasks()]);
	assert.equal(sessionReads - readsBefore, 1);
	assert.equal(taskRequests, 2);
	assert.notEqual(accessToken, oldAccess);
	const sessionResponse = await request(sessionPath);
	assert.match(sessionResponse.headers.get("cache-control"), /no-store/);
	const data = await sessionResponse.json();
	assert.ok(Number.isSafeInteger(data.session.tokenUpdatedAt));
	assert.deepEqual(data, {
		user: { id: "7", role: "ADMIN" },
		session: {
			expiresAt: data.session.expiresAt,
			accessToken,
			tokenUpdatedAt: data.session.tokenUpdatedAt,
		},
	});
	assert.ok(!JSON.stringify(data).includes(oldRefresh));
	assert.ok(!JSON.stringify(data).includes(refreshToken));
	assert.equal(refreshes, 1);
	assert.equal((await request(resultsPath)).status, 200);
	assert.deepEqual(await getKimResults(42), results);
	assert.equal((await request(editPath)).status, 200);
	assert.deepEqual(await getKimTasks(42), kimTasks);
	const changes = { name: "Пробный КЕГЭ", description: null, taskIds: [8, 12] };
	await updateKim({ kimId: 42, ...changes });
	assert.deepEqual(savedKim, changes);
	forbidden = true;
	await assert.rejects(
		getKimTasks(42),
		(error) => error.response.status === 403,
	);
	await assert.rejects(
		updateKim({ kimId: 42, ...changes, taskIds: [12] }),
		(error) => error.response.status === 403,
	);
	assert.deepEqual(savedKim, changes);
	await assert.rejects(
		getKimResults(42),
		(error) => error.response.status === 403,
	);
	forbidden = false;
	const form = new FormData();
	form.set("file", new Blob(["test upload"]), "example.txt");
	assert.equal(
		(await adminClient.post("attachments/createFile", form)).status,
		204,
	);
	assert.match(lastUpload.type, /multipart\/form-data; boundary=/);
	assert.match(lastUpload.body, /test upload/);
	assert.equal((await post("/api/auth/sign-out", {})).status, 200);
	assert.equal(jar.size, 0);
	await assert.rejects(tasks(), /Сессия истекла/);
	assert.equal(redirects.pop(), "/login?callbackUrl=%2Fadmin%2Ftasks");
	assert.equal(taskRequests, 2);

	lifetime = 15;
	assert.equal((await login()).status, 200);
	role = "STUDENT";
	await assert.rejects(tasks(), /Сессия истекла/);
	assert.equal(redirects.pop(), "/login?callbackUrl=%2Fadmin%2Ftasks");
	assert.equal(jar.size, 0);

	role = "ADMIN";
	lifetime = 1800;
	assert.equal((await login()).status, 200);
	// A 401 can reach the browser while Better Auth still has a valid-looking JWT.
	const { session: previous } = await (await request(sessionPath)).json();
	accessToken = undefined;
	const before401 = refreshes;
	const requestsBefore401 = taskRequests;
	await Promise.all([tasks(), tasks()]);
	assert.equal(refreshes - before401, 1);
	assert.equal(taskRequests - requestsBefore401, 2);
	assert.equal(redirects.length, 0);

	// Another tab reports the old 401 after the replacement cookie has arrived.
	const late = await request(sessionPath, {
		headers: {
			"X-KEGE-Rejected-Token-Version": String(previous.tokenUpdatedAt),
		},
	});
	const { session: current } = await late.json();
	assert.notEqual(current.tokenUpdatedAt, previous.tokenUpdatedAt);
	assert.ok(current.accessToken === accessToken);
	assert.equal(refreshes - before401, 1);

	forbidden = true;
	await assert.rejects(tasks(), (e) => e.response?.status === 403);
	forbidden = false;
	assert.equal(refreshes - before401, 1);
	assert.equal(redirects.length, 0);

	accessToken = undefined;
	refreshUnavailable = true;
	await assert.rejects(tasks(), /временно недоступен/);
	assert.equal(redirects.length, 0);
	assert.ok(jar.size >= 3);
	refreshUnavailable = false;
	lastUpload = undefined;
	assert.equal(
		(await adminClient.post("attachments/createFile", form)).status,
		204,
	);
	assert.match(lastUpload.body, /test upload/);
	assert.equal(refreshes - before401, 2);

	denyAccess = true;
	const rejectedBefore = rejectedRequests;
	await assert.rejects(
		tasks(),
		(e) => e.response?.status === 401 && !e.config.headers.Authorization,
	);
	assert.equal(rejectedRequests - rejectedBefore, 2);
	assert.equal(refreshes - before401, 3);
	assert.equal(redirects.pop(), "/login?callbackUrl=%2Fadmin%2Ftasks");
	assert.equal(jar.size, 0);

	denyAccess = false;
	assert.equal((await login()).status, 200);
	accessToken = undefined;
	refreshToken = undefined;
	const rejectedBeforeExpiry = rejectedRequests;
	await assert.rejects(tasks(), /Сессия истекла/);
	assert.equal(rejectedRequests - rejectedBeforeExpiry, 1);
	assert.equal(redirects.pop(), "/login?callbackUrl=%2Fadmin%2Ftasks");
	assert.equal(jar.size, 0);
});
