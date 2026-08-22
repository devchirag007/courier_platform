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

    findByClientOrderId = async (clientOrderId: string) => {
        return Order.findOne({ clientOrderId }).exec()
    }

    findById = async (id: string) => {
        return Order.findById(id).exec()
    }

    create = async (order: CreateOrderData) => {
        return Order.create(order)
    }

    // updateById = async (id: string, order: UpdateOrderData) => {
    //     return Order.findByIdAndUpdate(id, { $set: order }, { returnDocument: "after", runValidators: true }).exec()
    // }

    updateById = async (id: string, exprectedVersion: number, order: UpdateOrderData) => {
        return Order.findOneAndUpdate({ _id: id, __v: exprectedVersion }, { $set: order, $inc: { __v: 1 } }, { returnDocument: "after", runValidators: true }).exec()
    }


}

export const orderRepository = new OrderRepository()