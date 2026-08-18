import { BulkBatch, BulkBatchItem } from "../models/bulkBatch.model.js";
import { BatchItemStatus } from "../types/order.types.js";
import { NormalizedOrderInput } from "../types/courier.types.js";

export interface CreateBatchItemData {
    batchId: string;
    clientOrderId: string;
    courierPartner: string;
    payload: NormalizedOrderInput;
}

export interface UpdateBatchItemData {
    status?: BatchItemStatus;
    orderId?: string;
    errorCode?: string;
    errorMessage?: string;
}

export const createBatch = async (totalOrders: number) => {
    return BulkBatch.create({ totalOrders });
};

export const findBatchById = async (batchId: string) => {
    return BulkBatch.findById(batchId).exec();
};

export const createBatchItems = async (items: CreateBatchItemData[]) => {
    return BulkBatchItem.insertMany(items, { ordered: false });
};

export const findBatchItemById = async (id: string) => {
    return BulkBatchItem.findById(id).exec();
};

export const findItemsByBatchId = async (batchId: string) => {
    return BulkBatchItem.find({ batchId }).exec();
};

export const updateBatchItemById = async (id: string, data: UpdateBatchItemData) => {
    return BulkBatchItem.findByIdAndUpdate(
        id,
        { $set: data },
        { returnDocument: "after", runValidators: true }
    ).exec();
};