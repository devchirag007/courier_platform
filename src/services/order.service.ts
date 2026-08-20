import { Types } from "mongoose";
import { orderRepository } from "../repositories/order.repository.js";
import { trackingEventRepository } from "../repositories/trackingEvent.repository.js";
import { NormalizedOrderInput } from "../types/courier.types.js";
import { ConflictError, CourierError, OrderNotFoundError, ValidationError } from "../types/error.types.js";
import { ORDER_STATUS, TERMINAL_STATUSES } from "../types/order.types.js";
import { getAdapter } from "./courier/registry.js";


export const getOrders = async (cursor: string, limit: number) => {
    if (cursor && !Types.ObjectId.isValid(cursor)) {
        throw new ValidationError("Invalid cursor")
    }

    const orders = await orderRepository.find(cursor, limit + 1)
    const hasMore = orders.length > limit
    const items = hasMore ? orders.slice(0, limit) : orders

    const nextCursor = hasMore ? items[items.length - 1]._id : null

    return {
        data: items,
        nextCursor
    }
}

export const createOrder = async (courierPartner: string, payload: NormalizedOrderInput) => {

    const existing = await orderRepository.findByClientOrderId(payload.clientOrderId)

    // a completed order is idempotent; a failed one is retryable
    if (existing && existing.status !== ORDER_STATUS.FAILED) {
        return { order: existing, created: false };
    }

    const adapter = getAdapter(courierPartner)

    // reuse the failed order rather than creating a duplicate
    const order = existing ?? await orderRepository.create({
        clientOrderId: payload.clientOrderId,
        courierPartner,
        status: ORDER_STATUS.PENDING,
        normalizedPayload: payload,
    });

    try {
        const result = await adapter.createOrder(payload)

        return {
            order: await orderRepository.updateById(order.id, {
                status: ORDER_STATUS.CREATED,
                courierOrderId: result.courierOrderId,
                awbNumber: result.awbNumber,
                courierRequest: result.rawRequest,
                courierResponse: result.rawResponse,
            }), created: true
        }
    } catch (err: unknown) {

        await orderRepository.updateById(order.id, {
            status: ORDER_STATUS.FAILED,
            failureReason: err instanceof Error ? err.message : String(err),
        })

        throw err
    }
}

export const trackOrder = async (orderId: string) => {
    const order = await orderRepository.findById(orderId)
    if (!order) throw new OrderNotFoundError(orderId)

    if (TERMINAL_STATUSES.includes(order.status)) {
        return order
    }

    const adapter = getAdapter(order.courierPartner)
    const result = await adapter.trackShipment(order.courierOrderId!, order.awbNumber!)

    await trackingEventRepository.create({
        orderId: orderId,
        status: result.normalizedStatus,
        rawPayload: result.rawResponse,
    })

    return await orderRepository.updateById(orderId, {
        status: result.normalizedStatus,
    })
}


export const cancelOrder = async (orderId: string) => {
    const order = await orderRepository.findById(orderId)
    if (!order) throw new OrderNotFoundError(orderId)

    if (TERMINAL_STATUSES.includes(order.status)) {
        throw new ConflictError(`Cannot cancel order in ${order.status} state`);
    }

    const adapter = getAdapter(order.courierPartner)
    const result = await adapter.cancelOrder(order.courierOrderId!, order.awbNumber!)

    if (!result.success) {
        throw new CourierError("Courier rejected the cancellation");
    }

    await trackingEventRepository.create({
        orderId,
        status: ORDER_STATUS.CANCELLED,
        rawPayload: result.rawResponse,
    })

    return orderRepository.updateById(orderId, { status: ORDER_STATUS.CANCELLED });

}