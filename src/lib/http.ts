import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from "axios";

export interface RetryableRequestConfig extends InternalAxiosRequestConfig {
    _retriedAuth?: boolean;
    _retryCount?: number;
}

export const createHttpClient = (baseURL: string, timeoutMs = 10000): AxiosInstance => {
    return axios.create({ baseURL, timeout: timeoutMs });
};

export const attachRetryInterceptor = (http: AxiosInstance, maxRetries = 3) => {
    http.interceptors.response.use(
        (response) => response,
        async (error: AxiosError) => {
            const config = error.config as RetryableRequestConfig;
            if (!config) throw error;

            // no response = network error/timeout; 5xx = upstream broken. Both worth retrying.
            const isRetryable = !error.response || error.response.status >= 500;

            config._retryCount = config._retryCount ?? 0;

            if (isRetryable && config._retryCount < maxRetries) {
                config._retryCount += 1;
                const base = 500 * 2 ** (config._retryCount - 1);   // 500, 1000, 2000
                const jitter = Math.random() * 250;
                await new Promise((r) => setTimeout(r, base + jitter));
                return http.request(config);
            }

            throw error;
        }
    );
};