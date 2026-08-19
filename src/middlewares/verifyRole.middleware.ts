import { NextFunction, Request, Response } from "express";
import { UserRole } from "../models/user.model.js";
import { AuthRequest, JWTPayload } from "./auth.middleware.js";
import { AuthError } from "../types/error.types.js";

export const verifyRole = (requiredRoles: UserRole[]) => {
    return (req: AuthRequest, res: Response, next: NextFunction) => {
        const { role } = req.user as JWTPayload

        if (!requiredRoles.includes(role as UserRole)) {
            throw new AuthError(`${req.user?.username} is not Authorized to make this request`)
        }

        next()
    }
}