import { NextFunction, Request, Response } from "express";
import { createOrder, trackOrder, cancelOrder, getOrders } from "../services/order.service.js";


export const getOrdersHandler = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const cursor: string = req.query.cursor as string
        const limit: number = Number(req.query.limit)

        const data = await getOrders(cursor, limit)

        res.status(200).json({
            success: true,
            data
        })
    } catch (err) {
        next(err)
    }
}

export const createOrderHandler = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { courierPartner, ...payload } = req.body

        const { order, created } = await createOrder(courierPartner, payload)

        res.status(created ? 201 : 200).json({
            success: true,
            data: order
        })

    } catch (err) {
        next(err)
    }
}

export const trackOrderHandler = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { orderId } = req.params
        const order = await trackOrder(orderId as string)

        res.status(200).json({
            success: true,
            data: order
        })

    } catch (err) {
        next(err)
    }
}

export const cancelOrderHandler = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { orderId } = req.params
        const order = await cancelOrder(orderId as string)

        res.status(200).json({
            success: true,
            data: order
        })
    } catch (err) {
        next(err)
    }
}