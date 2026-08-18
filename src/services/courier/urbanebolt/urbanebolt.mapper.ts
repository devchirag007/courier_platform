import { NormalizedOrderInput } from "../../../types/courier.types.js";
import { CourierError } from "../../../types/error.types.js";
import { OrderStatus, ORDER_STATUS } from "../../../types/order.types.js";
import { UrbaneBoltManifestItem, UrbaneBoltManifestResponse } from "../../../types/urbanebolt.types.js";

export function normalizeToUrbaneBolt(
    input: NormalizedOrderInput,
    customerCode: string,
    config: { serviceType?: string; payMode?: string; itemDescription?: string } = {}
): UrbaneBoltManifestItem {
    const { clientOrderId, pickupAddress, deliveryAddress, packageDetails } = input;

    return {
        customerCode,
        orderNumber: clientOrderId,
        declaredValue: packageDetails.declaredValue ?? 0,
        itemDescription: config.itemDescription ?? "Shipment",
        collectableValue: 0,
        height: packageDetails.height,
        length: packageDetails.length,
        breadth: packageDetails.width,
        pieces: 1,
        weight: packageDetails.weightKg,
        serviceType: config.serviceType ?? "SDD",
        payMode: config.payMode ?? "PPD",

        shprName: pickupAddress.name,
        shprCity: pickupAddress.city,
        shprState: pickupAddress.state,
        shprAddress: pickupAddress.addressLine,
        shprPincode: Number(pickupAddress.pincode),
        shprMobile: Number(pickupAddress.phone),
        shprEmail: pickupAddress.email ?? "noreply@courierplatform.com",
        shprCountry: "INDIA",
        shprAddressType: "Seller",

        consName: deliveryAddress.name,
        consCity: deliveryAddress.city,
        consState: deliveryAddress.state,
        consAddress: deliveryAddress.addressLine,
        consPincode: Number(deliveryAddress.pincode),
        consMobile: Number(deliveryAddress.phone),
        consEmail: deliveryAddress.email ?? "noreply@courierplatform.com",
        consCountry: "INDIA",
        consAddressType: "Home",

        rtnName: pickupAddress.name,
        rtnCity: pickupAddress.city,
        rtnState: pickupAddress.state,
        rtnAddress: pickupAddress.addressLine,
        rtnPincode: Number(pickupAddress.pincode),
        rtnMobile: Number(pickupAddress.phone),
        rtnEmail: pickupAddress.email ?? "noreply@courierplatform.com",
        rtnCountry: "INDIA",
        rtnAddressType: "Seller",

        invoiceNumber: clientOrderId,
        invoiceDate: new Date().toISOString().split("T")[0],
        invoiceValue: packageDetails.declaredValue ?? 0,
        itemQuantity: 1,
    };
}

export function parseUrbaneBoltResponse(response: UrbaneBoltManifestResponse) {
    const success = response.successResponse?.[0];
    if (!success) {
        throw new CourierError("UrbaneBolt response contained no successResponse entry");
    }

    return {
        awbNumber: String(success.awbNumber),
        courierOrderId: success.orderNumber,
        shippingLabel: success.shippingLabel,
    };
}

const URBANEBOLT_STATUS_MAP: Record<string, OrderStatus> = {
    MAN: ORDER_STATUS.CREATED,
    PKD: ORDER_STATUS.PICKED_UP,
    INT: ORDER_STATUS.IN_TRANSIT,
    OFD: ORDER_STATUS.OUT_FOR_DELIVERY,
    DEL: ORDER_STATUS.DELIVERED,
    CAN: ORDER_STATUS.CANCELLED,
    RTO: ORDER_STATUS.RTO,
};

export function mapUrbaneBoltStatus(code: string): OrderStatus {
    const mapped = URBANEBOLT_STATUS_MAP[code];
    if (!mapped) {
        console.warn(`Unmapped UrbaneBolt status code: ${code}`);
        return ORDER_STATUS.IN_TRANSIT;
    }
    return mapped;
}