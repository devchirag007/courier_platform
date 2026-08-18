import { Mongoose } from "mongoose";
import { OrderStatus } from "../types/order.types.js";
import { TrackingEvent } from "../models/trackingEvent.model.js";

export interface CreateTrackingEventData {
    orderId: string,
    status: OrderStatus,
    rawPayload: unknown,
}

export class TrackingEventRepository {
    create = (data: CreateTrackingEventData) => {
        return TrackingEvent.create(data)
    }

    findByOrderId = (orderId: string) => {
        return TrackingEvent.find({ orderId }).sort({ occurredAt: -1 }).exec()
    }
}

export const trackingEventRepository = new TrackingEventRepository()