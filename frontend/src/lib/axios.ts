import axios from "axios";
import axiosRetry from "axios-retry";
import { getAccessToken, loginUrl, signOut } from "@/lib/admin-auth";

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

adminClient.interceptors.request.use(async (config) => {
	if (
		!apiUrl ||
		new URL(adminClient.getUri(config)).origin !== new URL(apiUrl).origin
	) {
		throw new Error("Unexpected admin API origin");
	}
	config.headers.set("Authorization", `Bearer ${await getAccessToken()}`);
	return config;
});

adminClient.interceptors.response.use(undefined, async (error: unknown) => {
	if (axios.isAxiosError(error)) {
		error.config?.headers.delete("Authorization");
		if (error.response?.status === 401) {
			const login = loginUrl();
			await signOut(login).catch(() => window.location.replace(login));
		}
	}
	throw error;
});

export default apiClient;
