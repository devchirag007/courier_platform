import jwt from "jsonwebtoken";
import { NextFunction, Request, Response } from "express";
import { AuthError } from "../types/error.types.js";
import { env } from "../config/env.js";

export interface AuthRequest extends Request {
    user?: {
        username: string,
        role: string
    }
}

export interface JWTPayload {
    username: string,
    role: string
}

const verifyToken = (token: string, secret: string): JWTPayload => {
    try {
        return jwt.verify(token, secret) as JWTPayload
    } catch (err) {
        throw new AuthError("Invalid JWT")
    }
}

export const auth = (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization
    if (!authHeader) throw new AuthError("Authorization header missing")

    const [type, token] = authHeader.split(" ")
    if (type !== "Bearer" && !token) throw new AuthError("Invalid Authrization format")

    req.user = verifyToken(token, env.JWT_SECRET)

    next()
}