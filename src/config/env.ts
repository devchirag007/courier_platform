import "dotenv/config"
import z from "zod";

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().default(3000),
    MONGO_URI: z.string().min(1, "MONGO_URI is required"),
    URBANEBOLT_BASE_URL: z.string().url().default("https://uat.urbanebolt.in"),
    URBANEBOLT_USERNAME: z.string().min(1, "URBANEBOLT_USERNAME is required"),
    URBANEBOLT_PASSWORD: z.string().min(1, "URBANEBOLT_PASSWORD is required"),
    URBANEBOLT_CUSTOMER_CODE: z.string().min(1, "URBANEBOLT_CUSTOMER_CODE is required"),
    URBANEBOLT_TIMEOUT_MS: z.coerce.number().default(10000),
    URBANEBOLT_MAX_RETRIES: z.coerce.number().default(3),
    REDIS_HOST: z.string().default("127.0.0.1"),
    REDIS_PORT: z.coerce.number().default(6379),
    BULK_WORKER_CONCURRENCY: z.coerce.number().default(5),
    JWT_SECRET: z.string().min(1, "JWT_SECRET is required")
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
    console.error("Environment Variables are invalid")
    console.error(z.treeifyError(result.error))
    process.exit(1)
}

export const env = result.data