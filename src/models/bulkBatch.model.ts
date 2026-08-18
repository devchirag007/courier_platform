import mongoose, { HydratedDocument, InferSchemaType, Schema } from "mongoose";
import { BATCH_ITEM_STATUS } from "../types/order.types.js";

const bulkBatchSchema = new Schema({
    totalOrders: { type: Number, required: true }
}, { timestamps: true })

export const BulkBatch = mongoose.model("BulkBatch", bulkBatchSchema)

const bulkBatchItemSchema = new Schema({
    batchId: { type: Schema.Types.ObjectId, ref: "BulkBatch", required: true },
    clientOrderId: { type: String, required: true },
    courierPartner: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },

    orderId: { type: Schema.Types.ObjectId, ref: "Order" },
    status: { type: String, enum: Object.values(BATCH_ITEM_STATUS), default: BATCH_ITEM_STATUS.PENDING, required: true },
    errorCode: { type: String },
    errorMessage: { type: String }
}, { timestamps: true })

bulkBatchItemSchema.index({ batchId: 1, clientOrderId: 1 }, { unique: true });
bulkBatchItemSchema.index({ orderId: 1 }, { unique: true, sparse: true })
bulkBatchItemSchema.index({ bactchId: 1, status: 1 })

export type BulkBatchItemDoc = HydratedDocument<InferSchemaType<typeof bulkBatchItemSchema>>

export const BulkBatchItem = mongoose.model("BulkBatchItem", bulkBatchItemSchema)