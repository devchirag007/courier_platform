import { Queue } from "bullmq";
import { redisConnection } from "./connection.js";

export const BULK_ORDER_QUEUE = "bulk-order"

export interface BulkOrderJobData {
    batchItemId: string
}

export const bulkOrderQueue = new Queue<BulkOrderJobData>(BULK_ORDER_QUEUE, {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 1000 },
        removeOnComplete: 1000,
        removeOnFail: 5000
    }
})