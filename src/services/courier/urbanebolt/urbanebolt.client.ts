import axios, { AxiosError, AxiosInstance } from "axios"
import { UrbaneBoltAuthResponse, UrbaneBoltCancelResponse, UrbaneBoltManifestItem, UrbaneBoltManifestResponse, UrbaneBoltTrackingResponse } from "../../../types/urbanebolt.types.js"
import { attachRetryInterceptor, createHttpClient, RetryableRequestConfig } from "../../../lib/http.js"

const TOKEN_EXPIRY_BUFFER_MS = 60_000

export class UrbaneBoltClient {
    private token: string | null = null
    private tokenExpiredAt: Date | null = null
    private tokenPromise: Promise<string> | null = null
    private http: AxiosInstance;


    constructor(
        private baseUrl: string,
        private username: string,
        private password: string,
        options?: { timeoutMs?: number; maxRetries?: number }
    ) {
        this.http = createHttpClient(baseUrl, options?.timeoutMs);
        this.setupAuthInterceptor();
        attachRetryInterceptor(this.http, options?.maxRetries);
    }

    private setupAuthInterceptor = () => {
        // request: attach a fresh token to every outgoing call
        this.http.interceptors.request.use(async (config) => {
            const token = await this.getToken();
            config.headers.Authorization = `Bearer ${token}`;
            config.headers.Referer = this.baseUrl;
            return config;
        });

        // response: on 401, drop the cached token and retry exactly once
        this.http.interceptors.response.use(
            (response) => response,
            async (error: AxiosError) => {
                const config = error.config as RetryableRequestConfig;
                if (!config) throw error;

                if (error.response?.status === 401 && !config._retriedAuth) {
                    config._retriedAuth = true;
                    this.token = null;
                    this.tokenExpiredAt = null;
                    return this.http.request(config);   // request interceptor fetches a new token
                }

                throw error;
            }
        );
    };

    getToken = async (): Promise<string> => {
        if (this.token && this.tokenExpiredAt && new Date() < this.tokenExpiredAt) {
            return this.token
        }

        if (!this.tokenPromise) {
            this.tokenPromise = this.fetchToken()
        }

        return this.tokenPromise
    }

    private fetchToken = async (): Promise<string> => {
        try {
            const response = await axios.post<UrbaneBoltAuthResponse>(
                `${this.baseUrl}/api/v1/auth/getToken/`,
                { username: this.username, password: this.password },
                { headers: { "Content-Type": "application/json" } }
            )

            this.token = response.data.access_token

            this.tokenExpiredAt = new Date(new Date(response.data.expires).getTime() - TOKEN_EXPIRY_BUFFER_MS)

            return this.token

        } finally {
            this.tokenPromise = null
        }
    }

    createManifest = async (items: UrbaneBoltManifestItem[]): Promise<UrbaneBoltManifestResponse> => {
        const response = await this.http.post<UrbaneBoltManifestResponse>("/api/v1/services/manifest/", items);
        return response.data;
    };

    trackShipment = async (awb: string): Promise<UrbaneBoltTrackingResponse> => {
        const response = await this.http.get<UrbaneBoltTrackingResponse>("/api/v1/services/tracking-pub", { params: { awb } });
        return response.data;
    };

    cancelShipment = async (awb: string): Promise<UrbaneBoltCancelResponse> => {
        const response = await this.http.post<UrbaneBoltCancelResponse>("/api/v1/services/cancel/", { awbs: awb });
        return response.data;
    };

}