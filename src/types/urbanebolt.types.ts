export interface UrbaneBoltAuthResponse {
    access_token: string;
    expires: string;
}

export interface UrbaneBoltManifestItem {
    customerCode: string;
    orderNumber: string;
    declaredValue: number;
    itemDescription: string;
    collectableValue: number;
    height: number;
    length: number;
    breadth: number;
    pieces: number;
    weight: number;
    serviceType: string;
    payMode: string;

    shprName: string; shprCity: string; shprState: string; shprAddress: string;
    shprPincode: number; shprMobile: number; shprEmail: string;
    shprCountry: string; shprAddressType: string;

    consName: string; consCity: string; consState: string; consAddress: string;
    consPincode: number; consMobile: number; consEmail: string;
    consCountry: string; consAddressType: string;

    rtnName: string; rtnCity: string; rtnState: string; rtnAddress: string;
    rtnPincode: number; rtnMobile: number; rtnEmail: string;
    rtnCountry: string; rtnAddressType: string;

    invoiceNumber: string;
    invoiceDate: string;
    invoiceValue: number;
    itemQuantity: number;
}

export interface UrbaneBoltManifestResponse {
    successResponse?: Array<{
        awbNumber: number | string;
        orderNumber: string;
        routeCode?: string;
        shippingLabel?: string;
    }>;
    errorResponse?: Array<{ message: string; orderNumber?: string }>;
}

export interface UrbaneBoltTrackingResponse {
    data: {
        currentStatusCode: string;
        awbNumber?: string;
        [key: string]: unknown;
    };
}

export interface UrbaneBoltCancelResponse {
    successResponse: Array<{ awbNumber: string | number }>;
    errorResponse?: Array<{ message: string }>;
}