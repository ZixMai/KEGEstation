import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
	server: {
		BETTER_AUTH_URL: z.url(),
		BETTER_AUTH_SECRET: z.string().min(32),
		KEGE_API_URL: z.url().optional(),
	},
	client: {
		NEXT_PUBLIC_API_URL: z.url(),
	},
	runtimeEnv: {
		BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
		BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
		KEGE_API_URL: process.env.KEGE_API_URL,
		NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
	},
	skipValidation: process.env.SKIP_ENV_VALIDATION === "1",
	emptyStringAsUndefined: true,
});
