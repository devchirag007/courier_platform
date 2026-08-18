import mongoose, { HydratedDocument, InferSchemaType, Schema } from "mongoose";
import { ORDER_STATUS } from "../types/order.types.js";

const orderSchema = new Schema({
    clientOrderId: { type: String, required: true, unique: true },
    courierPartner: { type: String, required: true },
    courierOrderId: { type: String },
    awbNumber: { type: String },

    status: {
        type: String,
        enum: Object.values(ORDER_STATUS),
        default: ORDER_STATUS.PENDING,
        required: true
    },

    normalizedPayload: { type: Schema.Types.Mixed, required: true },
    courierRequest: { type: Schema.Types.Mixed },
    courierResponse: { type: Schema.Types.Mixed },

    failureReason: { type: String },
    retryCount: { type: Number, default: 0 }
}, { timestamps: true })


orderSchema.index({ courierPartner: 1 })
orderSchema.index({ status: 1 })
orderSchema.index({ createdAt: -1 })

export type OrderDoc = HydratedDocument<InferSchemaType<typeof orderSchema>>;

export const Order = mongoose.model("Order", orderSchema)