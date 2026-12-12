import axios, { type InternalAxiosRequestConfig } from "axios";
import axiosRetry from "axios-retry";
import { getAdminSession, loginUrl, signOut } from "@/lib/admin-auth";

const apiUrl = process.env.NEXT_PUBLIC_API_URL;

export const apiClient = axios.create({
	baseURL: apiUrl,
	timeout: 10000,
});

axiosRetry(apiClient, {
	retries: 5,
	retryDelay: axiosRetry.linearDelay(),
});

export const adminClient = axios.create({
	baseURL: apiUrl,
	timeout: 70000,
});

type AdminRequest = InternalAxiosRequestConfig & {
	adminUserId?: string;
	tokenUpdatedAt?: number;
	retriedAfter401?: boolean;
};

adminClient.interceptors.request.use(async (config: AdminRequest) => {
	if (
		!apiUrl ||
		new URL(adminClient.getUri(config)).origin !== new URL(apiUrl).origin
	) {
		throw new Error("Unexpected admin API origin");
	}
	const session = await getAdminSession(
		config.retriedAfter401 ? config.tokenUpdatedAt : undefined,
	);
	if (config.adminUserId && session.userId !== config.adminUserId)
		throw new Error("Пользователь изменился. Обновите страницу.");
	config.adminUserId = session.userId;
	config.tokenUpdatedAt = session.tokenUpdatedAt;
	config.headers.set("Authorization", `Bearer ${session.accessToken}`);
	return config;
});

adminClient.interceptors.response.use(undefined, async (error: unknown) => {
	if (axios.isAxiosError(error)) {
		const config: AdminRequest | undefined = error.config;
		config?.headers.delete("Authorization");
		if (error.response?.status === 401 && config) {
			if (!config.retriedAfter401 && config.tokenUpdatedAt !== undefined) {
				config.retriedAfter401 = true;
				return adminClient.request(config);
			}
			const login = loginUrl();
			await signOut(login).catch(() => window.location.replace(login));
		}
	}
	throw error;
});

export default apiClient;
