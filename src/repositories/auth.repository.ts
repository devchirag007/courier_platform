import { User, UserDoc, UserRole } from "../models/user.model.js"

export interface UserData {
    username: string,
    passwordHash: string,
    role: UserRole
}

class AuthRepository {
    findByUsername = async (username: string) => {
        return await User.findOne({ username }).exec()
    }

    create = async (user: UserData) => {
        return await User.create(user)
    }
}

export const authRepository = new AuthRepository()