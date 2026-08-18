import { randomUUID } from "crypto";
import { NextFunction, Request, Response } from "express";

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
    const start = Date.now()
    const requestId = randomUUID()

    res.setHeader("x-request-id", requestId)

    res.on("finish", () => {
        const duration = Date.now() - start
        console.log(`requestId: ${requestId}, method: ${req.method}, url: ${req.originalUrl}, statusCode: ${res.statusCode}, duration: ${duration}ms`)
    })

    next()
}