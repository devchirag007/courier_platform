import { bulkOrderQueue } from "../queues/bulkOrder.queue.js";
import { createBatch, createBatchItems, findBatchById, findItemsByBatchId } from "../repositories/bulkBatch.repository.js";
import { getAdapter } from "./courier/registry.js";
import { NotFoundError } from "../types/error.types.js";
import { BATCH_ITEM_STATUS } from "../types/order.types.js";
import { CreateOrderBody } from "../validators/order.validator.js";

export const createBulkOrders = async (orders: CreateOrderBody[]) => {

    for (const order of orders) {
        getAdapter(order.courierPartner);
    }

    const batch = await createBatch(orders.length);

    const items = await createBatchItems(
        orders.map(({ courierPartner, ...payload }) => ({
            batchId: batch.id,
            clientOrderId: payload.clientOrderId,
            courierPartner,
            payload,
        }))
    );

    await bulkOrderQueue.addBulk(
        items.map((item) => ({
            name: "process-order",
            data: { batchItemId: item.id },
            opts: { jobId: `batch-item-${item.id}` },
        }))
    );

    return {
        batchId: batch.id,
        totalOrders: orders.length,
        status: "PROCESSING",
    };
};

export const getBatchStatus = async (batchId: string) => {
    const batch = await findBatchById(batchId);
    if (!batch) {
        throw new NotFoundError("Batch", batchId);
    }

    const items = await findItemsByBatchId(batchId);

    const counts = {
        pending: items.filter((i) => i.status === BATCH_ITEM_STATUS.PENDING).length,
        success: items.filter((i) => i.status === BATCH_ITEM_STATUS.SUCCESS).length,
        failed: items.filter((i) => i.status === BATCH_ITEM_STATUS.FAILED).length,
    };

    return {
        batchId: batch.id,
        totalOrders: batch.totalOrders,
        status: counts.pending > 0 ? "PROCESSING" : "COMPLETED",
        counts,
        items: items.map((i) => ({
            clientOrderId: i.clientOrderId,
            courierPartner: i.courierPartner,
            status: i.status,
            orderId: i.orderId ?? null,
            errorCode: i.errorCode ?? null,
            errorMessage: i.errorMessage ?? null,
        })),
    };
};