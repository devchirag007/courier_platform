import { NextFunction, Request, Response } from "express";
import { AppError, DuplicateResourceError } from "../types/error.types.js";
import { isDuplicateKeyError } from "../lib/mongo.js";

export const errorHandler = (err: unknown, req: Request, res: Response, next: NextFunction) => {
    console.error(err)


    if (isDuplicateKeyError(err)) {
        err = new DuplicateResourceError("Resource already exists")
    }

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


// for i in {1..5}; do
//   curl -s -X POST http://localhost:3000/api/v1/orders \
//     -H "Content-Type: application/json" \
//     -d @race-test.json &
// done
// wait