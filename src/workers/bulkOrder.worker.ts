import { Worker, Job } from "bullmq";
import { redisConnection } from "../queues/connection.js";
import { BULK_ORDER_QUEUE, BulkOrderJobData } from "../queues/bulkOrder.queue.js";
import { findBatchItemById, updateBatchItemById } from "../repositories/bulkBatch.repository.js";
import { createOrder } from "../services/order.service.js";
import { BATCH_ITEM_STATUS } from "../types/order.types.js";
import { AppError } from "../types/error.types.js";
import { env } from "../config/env.js";

const processJob = async (job: Job<BulkOrderJobData>) => {
    const { batchItemId } = job.data;

    const item = await findBatchItemById(batchItemId);

    if (!item) {
        // nothing to retry against — don't throw, or BullMQ will retry 3 times pointlessly
        console.error(`Batch item not found: ${batchItemId}`);
        return;
    }

    console.log("payload:", JSON.stringify(item.payload));

    if (item.status === BATCH_ITEM_STATUS.SUCCESS) {
        return;   // already done — idempotent replay
    }

    try {
        const { order } = await createOrder(item.courierPartner, item.payload as any);

        await updateBatchItemById(batchItemId, {
            status: BATCH_ITEM_STATUS.SUCCESS,
            orderId: order!.id,
        });
    } catch (err) {
        const isLastAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);

        if (isLastAttempt) {
            await updateBatchItemById(batchItemId, {
                status: BATCH_ITEM_STATUS.FAILED,
                errorCode: err instanceof AppError ? err.errorCode : "INTERNAL_ERROR",
                errorMessage: err instanceof Error ? err.message : String(err),
            });
        }

        throw err;   // let BullMQ handle the retry
    }
};

export const bulkOrderWorker = new Worker<BulkOrderJobData>(
    BULK_ORDER_QUEUE,
    processJob,
    {
        connection: redisConnection,
        concurrency: env.BULK_WORKER_CONCURRENCY,
    }
);

bulkOrderWorker.on("completed", (job) => {
    console.log(`Job ${job.id} completed`);
});

bulkOrderWorker.on("failed", (job, err) => {
    console.error(`Job ${job?.id} failed: ${err.message}`);
});