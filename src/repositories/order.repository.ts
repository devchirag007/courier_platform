import { Types } from "mongoose"
import { Order } from "../models/order.model.js"
import { NormalizedOrderInput } from "../types/courier.types.js"
import { OrderStatus } from "../types/order.types.js"

export interface CreateOrderData {
    clientOrderId: string,
    courierPartner: string,
    status: OrderStatus,
    normalizedPayload: NormalizedOrderInput
}
export interface UpdateOrderData {
    status?: OrderStatus,
    courierOrderId?: string,
    awbNumber?: string,
    courierRequest?: unknown,
    courierResponse?: unknown,
    failureReason?: string,
    retryCount?: number
}

class OrderRepository {

    find = async (cursor: string | null, limit: number) => {

        const query: any = {}

        if (cursor) {
            query._id = { $lt: new Types.ObjectId(cursor) }
        }

        return Order.find(query).sort({ _id: -1 }).limit(limit)
    }

    findByClientOrderId = async (clientOrderId: string) => {
        return Order.findOne({ clientOrderId }).exec()
    }

    findById = async (id: string) => {
        return Order.findById(id).exec()
    }

    create = async (order: CreateOrderData) => {
        return Order.create(order)
    }

    updateById = async (id: string, order: UpdateOrderData) => {
        return Order.findByIdAndUpdate(id, { $set: order }, { returnDocument: "after", runValidators: true }).exec()
    }

}

export const orderRepository = new OrderRepository()