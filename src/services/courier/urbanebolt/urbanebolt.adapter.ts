import axios from "axios";
import { env } from "../../../config/env.js";
import { CancelResult, CourierAdapter, CreateOrderResult, NormalizedOrderInput, TrackResult } from "../../../types/courier.types.js";
import { CourierError } from "../../../types/error.types.js";
import { UrbaneBoltManifestResponse } from "../../../types/urbanebolt.types.js";
import { UrbaneBoltClient } from "./urbanebolt.client.js";
import { mapUrbaneBoltStatus, normalizeToUrbaneBolt, parseUrbaneBoltResponse } from "./urbanebolt.mapper.js";

export class UrbaneBoltAdapter implements CourierAdapter {
    readonly code = "urbanebolt";
    private client: UrbaneBoltClient;
    private customerCode: string;

    constructor() {
        this.customerCode = env.URBANEBOLT_CUSTOMER_CODE
        this.client = new UrbaneBoltClient(
            env.URBANEBOLT_BASE_URL,
            env.URBANEBOLT_USERNAME,
            env.URBANEBOLT_PASSWORD,
            { timeoutMs: env.URBANEBOLT_TIMEOUT_MS, maxRetries: env.URBANEBOLT_MAX_RETRIES }
        )
    }

    createOrder = async (input: NormalizedOrderInput): Promise<CreateOrderResult> => {
        const item = normalizeToUrbaneBolt(input, this.customerCode)
        let response: UrbaneBoltManifestResponse;
        try {
            response = await this.client.createManifest([item]);
        } catch (err) {
            const status = axios.isAxiosError(err) ? err.response?.status : undefined;
            throw new CourierError(
                `UrbaneBolt manifest request failed${status ? ` (HTTP ${status})` : ""}`
            );
        }

        const parsed = parseUrbaneBoltResponse(response);

        return {
            courierOrderId: parsed.courierOrderId,
            awbNumber: parsed.awbNumber,
            rawRequest: item,
            rawResponse: response,
        };
    }

    trackShipment = async (courierOrderId: string, awbNumber: string): Promise<TrackResult> => {
        const response = await this.client.trackShipment(awbNumber);

        return {
            status: response.data.currentStatusCode,
            normalizedStatus: mapUrbaneBoltStatus(response.data.currentStatusCode),
            rawResponse: response,
        };
    };

    cancelOrder = async (courierOrderId: string, awbNumber?: string): Promise<CancelResult> => {
        if (!awbNumber) {
            throw new CourierError("cancelOrder requires an awbNumber for UrbaneBolt");
        }

        const response = await this.client.cancelShipment(awbNumber);

        return {
            success: response.successResponse.length > 0,
            rawResponse: response,
        };
    };

}