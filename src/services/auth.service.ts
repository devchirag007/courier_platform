import bcypt from "bcrypt"
import jwt from "jsonwebtoken"
import { UserRole } from "../models/user.model.js"
import { authRepository } from "../repositories/auth.repository.js"
import { AuthError } from "../types/error.types.js"
import { env } from "../config/env.js"

export const register = async (username: string, password: string, role: UserRole) => {
    const existingUser = await authRepository.findByUsername(username)

    if (existingUser) {
        throw new AuthError("User already exist")
    }
    const passwordHash = await bcypt.hash(password, 10)
    const user = await authRepository.create({
        username,
        passwordHash,
        role
    })
    const token = jwt.sign({ username, role }, env.JWT_SECRET, { expiresIn: "15m" })
    return {
        user: {
            username: user.username,
            role: user.role
        },
        token
    }
}

export const login = async (username: string, password: string) => {
    const user = await authRepository.findByUsername(username)

    if (!user) {
        throw new AuthError("Invalid Username or Password")
    }

    const isValid = await bcypt.compare(password, user.passwordHash)

    if (!isValid) {
        throw new AuthError("Invalid Username or Password")
    }

    const token = jwt.sign({ username: user.username, role: user.role }, env.JWT_SECRET, { expiresIn: "15m" })

    return {
        user: {
            username: user.username,
            role: user.role
        },
        token
    }

}