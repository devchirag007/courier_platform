import { randomUUID } from "crypto";
import { CancelResult, CourierAdapter, CreateOrderResult, NormalizedOrderInput, TrackResult } from "../../types/courier.types.js";
import { CourierError } from "../../types/error.types.js";

export class MockAdapter implements CourierAdapter {
    readonly code = "mockcourier";

    async createOrder(input: NormalizedOrderInput): Promise<CreateOrderResult> {

        if (input.clientOrderId.includes("FAIL")) {
            throw new CourierError("Mock Courier: Simulated Failure");
        }

        const courierOrderId = randomUUID().slice(0, 8);
        const awbNumber = `AWB${Date.now()}`

        return {
            courierOrderId,
            awbNumber,
            rawRequest: input,
            rawResponse: {
                status: "SUCCESS",
                awbNumber
            }
        }
    }

    async trackShipment(courierOrderId: string, awbNumber: string): Promise<TrackResult> {
        return {
            status: "IN_TRANSIT",
            normalizedStatus: "IN_TRANSIT",
            rawResponse: {
                courierOrderId,
                status: "IN_TRANSIT"
            }
        }
    }

    async cancelOrder(courierOrderId: string, awbNumber?: string): Promise<CancelResult> {
        return {
            success: true,
            rawResponse: {
                courierOrderId,
                status: "CANCELLED"
            }
        }
    }

}