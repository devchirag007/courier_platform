import { NextFunction, Request, Response } from "express";
import { TooManyRequestsError } from "../types/error.types.js";

export interface RateLimitterEntry {
    numOfRequest: number,
    windowStart: number
}

const requests = new Map<string, RateLimitterEntry>()

export const rateLimiter = (maxRequests: number, windowMs: number) =>
    (req: Request, res: Response, next: NextFunction) => {

        const key = `${req.ip}:${req.baseUrl}${req.path}`
        const now = Date.now()
        const entry = requests.get(key)

        if (!entry || now >= entry.windowStart + windowMs) {
            requests.set(key, { numOfRequest: 1, windowStart: now })
            return next()
        }

        if (entry.numOfRequest >= maxRequests) {
            const retryAfter = Math.ceil((entry.windowStart + windowMs - now) / 1000);
            res.setHeader("Retry-After", retryAfter)
            return next(new TooManyRequestsError(`Rate limit exceed, Retry in ${retryAfter}s`))
        }

        entry.numOfRequest += 1
        return next()
    }