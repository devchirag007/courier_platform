import mongoose, { HydratedDocument, InferSchemaType, Schema } from "mongoose";
import { ORDER_STATUS } from "../types/order.types.js";

const trackingEventSchema = new Schema({
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    status: { type: String, enum: Object.values(ORDER_STATUS), required: true },
    rawPayload: { type: Schema.Types.Mixed, required: true },
    occurredAt: { type: Date, default: Date.now }
})

trackingEventSchema.index({ orderId: 1, occurredAt: -1 })

export type TrackingEventDoc = HydratedDocument<InferSchemaType<typeof trackingEventSchema>>

export const TrackingEvent = mongoose.model("TrackingEvent", trackingEventSchema)