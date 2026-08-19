import mongoose, { HydratedDocument, InferSchemaType, Mongoose, Schema } from "mongoose"

const tokenSchema = new Schema({
    refreshToken: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), expires: 0 }
})

export type TokenDoc = HydratedDocument<InferSchemaType<typeof tokenSchema>>

export const Token = mongoose.model("Token", tokenSchema)