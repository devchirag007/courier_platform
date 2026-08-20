import { Router } from "express";
import { createOrderHandler, trackOrderHandler, cancelOrderHandler, getOrdersHandler } from "../controllers/order.controller.js";
import { validate } from "../middlewares/validate.middleware.js";
import { bulkOrderSchema, createOrderSchema, listOrderSchema } from "../validators/order.validator.js";
import { createBulkOrdersHandler, getBatchStatusHandler } from "../controllers/bulk.controller.js";

const orderRouter = Router()

orderRouter.get("/", getOrdersHandler);
orderRouter.post("/", validate(createOrderSchema), createOrderHandler);
orderRouter.get("/:orderId/track", trackOrderHandler)
orderRouter.post("/:orderId/cancel", cancelOrderHandler)

orderRouter.post("/bulk", validate(bulkOrderSchema), createBulkOrdersHandler);
orderRouter.get("/bulk/:batchId", getBatchStatusHandler);

export default orderRouter