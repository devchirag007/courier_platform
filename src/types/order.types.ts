export const ORDER_STATUS = {
    PENDING: "PENDING",
    CREATED: "CREATED",
    PICKED_UP: "PICKED_UP",
    IN_TRANSIT: "IN_TRANSIT",
    OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
    DELIVERED: "DELIVERED",
    CANCELLED: "CANCELLED",
    FAILED: "FAILED",
    RTO: "RTO",
} as const;

export type OrderStatus = typeof ORDER_STATUS[keyof typeof ORDER_STATUS];

export const BATCH_ITEM_STATUS = {
    PENDING: "PENDING",
    SUCCESS: "SUCCESS",
    FAILED: "FAILED",
} as const;

export type BatchItemStatus = typeof BATCH_ITEM_STATUS[keyof typeof BATCH_ITEM_STATUS];

export const TERMINAL_STATUSES: OrderStatus[] = [
    ORDER_STATUS.DELIVERED,
    ORDER_STATUS.CANCELLED,
    ORDER_STATUS.FAILED,
];