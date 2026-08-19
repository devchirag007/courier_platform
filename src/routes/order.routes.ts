import { Router } from "express";
import { createOrderHandler, trackOrderHandler, cancelOrderHandler } from "../controllers/order.controller.js";
import { validate } from "../middlewares/validate.middleware.js";
import { bulkOrderSchema, createOrderSchema } from "../validators/order.validator.js";
import { createBulkOrdersHandler, getBatchStatusHandler } from "../controllers/bulk.controller.js";
import { rateLimiter } from "../middlewares/rateLimitter.middleware.js";

const orderRouter = Router()

orderRouter.post("/", validate(createOrderSchema), createOrderHandler);
orderRouter.get("/:orderId/track", rateLimiter(1, 5000), trackOrderHandler)
orderRouter.post("/:orderId/cancel", cancelOrderHandler)

orderRouter.post("/bulk", validate(bulkOrderSchema), createBulkOrdersHandler);
orderRouter.get("/bulk/:batchId", getBatchStatusHandler);

export default orderRouter