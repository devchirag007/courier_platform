import { NextFunction, Request, Response } from "express";
import { register, login } from "../services/auth.service.js";

export const registerHandler = async (req: Request, res: Response, next: NextFunction) => {
    const { username, password, role } = req.body
    const user = await register(username, password, role)

    return res.status(201).json({
        success: true,
        user
    })
}

export const loginHandler = async (req: Request, res: Response, next: NextFunction) => {
    const { username, password } = req.body
    const user = await login(username, password)

    return res.status(200).json({
        success: true,
        user
    })
}