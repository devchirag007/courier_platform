import { Router } from "express";
import { createOrderHandler, trackOrderHandler, cancelOrderHandler } from "../controllers/order.controller.js";
import { validate } from "../middlewares/validate.middleware.js";
import { bulkOrderSchema, createOrderSchema } from "../validators/order.validator.js";
import { createBulkOrdersHandler, getBatchStatusHandler } from "../controllers/bulk.controller.js";
import { auth } from "../middlewares/auth.middleware.js";
import { verifyRole } from "../middlewares/verifyRole.middleware.js";
import { UserRole } from "../models/user.model.js";

const orderRouter = Router()

orderRouter.post("/", validate(createOrderSchema), createOrderHandler);
orderRouter.get("/:orderId/track", auth, trackOrderHandler)
orderRouter.post("/:orderId/cancel", auth, verifyRole([UserRole.USER, UserRole.ADMIN]), cancelOrderHandler)

orderRouter.post("/bulk", validate(bulkOrderSchema), createBulkOrdersHandler);
orderRouter.get("/bulk/:batchId", getBatchStatusHandler);

export default orderRouter