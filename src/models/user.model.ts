import mongoose, { HydratedDocument, InferSchemaType, Schema } from "mongoose";

export enum UserRole {
    USER = "user",
    ADMIN = "admin"
}

const userSchema = new Schema({
    username: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: UserRole, default: "user" }
}, { timestamps: true })

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>

export const User = mongoose.model("User", userSchema)