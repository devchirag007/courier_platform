import type { OrderStatus } from "./order.types.js";

export interface Address {
    name: string;
    phone: string;
    addressLine: string;
    city: string;
    state: string;
    pincode: string;
    email?: string;
}

export interface PackageDetails {
    weightKg: number;
    length: number;
    width: number;
    height: number;
    declaredValue?: number;
}

export interface NormalizedOrderInput {
    clientOrderId: string;
    pickupAddress: Address;
    deliveryAddress: Address;
    packageDetails: PackageDetails;
}

export interface CreateOrderResult {
    courierOrderId: string;
    awbNumber: string;
    rawRequest: unknown;
    rawResponse: unknown;
}

export interface TrackResult {
    status: string;              // courier's own status string, kept for audit
    normalizedStatus: OrderStatus;
    rawResponse: unknown;
}

export interface CancelResult {
    success: boolean;
    rawResponse: unknown;
}

export interface CourierAdapter {
    readonly code: string;
    createOrder(input: NormalizedOrderInput): Promise<CreateOrderResult>;
    trackShipment(courierOrderId: string, awbNumber: string): Promise<TrackResult>;
    cancelOrder(courierOrderId: string, awbNumber?: string): Promise<CancelResult>;
}