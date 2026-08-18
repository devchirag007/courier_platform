import { NextFunction, Request, Response } from "express";
import { createBulkOrders, getBatchStatus } from "../services/bulk.service.js";

export const createBulkOrdersHandler = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { orders } = req.body;
        const result = await createBulkOrders(orders);

        res.status(202).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
};

export const getBatchStatusHandler = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { batchId } = req.params;
        const result = await getBatchStatus(batchId as string);

        res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
};