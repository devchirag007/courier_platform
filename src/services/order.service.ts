import { orderRepository } from "../repositories/order.repository.js";
import { trackingEventRepository } from "../repositories/trackingEvent.repository.js";
import { NormalizedOrderInput } from "../types/courier.types.js";
import { ConflictError, CourierError, OrderNotFoundError } from "../types/error.types.js";
import { ORDER_STATUS, TERMINAL_STATUSES } from "../types/order.types.js";
import { getAdapter } from "./courier/registry.js";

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

        const updated = await orderRepository.updateById(order.id, order.__v, {
            status: ORDER_STATUS.CREATED,
            courierOrderId: result.courierOrderId,
            awbNumber: result.awbNumber,
            courierRequest: result.rawRequest,
            courierResponse: result.rawResponse,
        })

        if (!updated) {
            throw new ConflictError("Order was modified with another requrest, Please try again")
        }

        return {
            order: updated, created: true
        }
    } catch (err: unknown) {

        const updated = await orderRepository.updateById(order.id, order.__v, {
            status: ORDER_STATUS.FAILED,
            failureReason: err instanceof Error ? err.message : String(err),
        })

        if (!updated) {
            throw new ConflictError("Order was modified with another requrest, Please try again")
        }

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

    const updated = await orderRepository.updateById(orderId, order.__v, {
        status: result.normalizedStatus,
    })

    if (!updated) {
        throw new ConflictError("Order was modified with another requrest, Please try again")
    }

    return updated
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

    const updated = await orderRepository.updateById(orderId, order.__v, { status: ORDER_STATUS.CANCELLED });

    if (!updated) {
        throw new ConflictError("Order was modified with another requrest, Please try again")
    }

    return updated

}