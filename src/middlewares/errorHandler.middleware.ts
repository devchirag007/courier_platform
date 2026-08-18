import { NextFunction, Request, Response } from "express";
import { AppError } from "../types/error.types.js";

export const errorHandler = (err: unknown, req: Request, res: Response, next: NextFunction) => {
    console.error(err)

    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            error: {
                code: err.errorCode,
                message: err.message,
                details: err.details
            }
        })
    }

    // fallback
    return res.status(500).json({
        error: {
            code: "INTERNAL_ERROR",
            message: "Something Went Wrong!"
        }
    })
}