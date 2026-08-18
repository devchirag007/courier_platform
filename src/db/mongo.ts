import mongoose from "mongoose";
import { env } from "../config/env.js";

export const connectDB = async () => {
    try {
        await mongoose.connect(env.MONGO_URI);
        console.log("Connected to courier_platform DB")
    } catch (err) {
        console.error("Failed to connect to MongoDB:", err);
        process.exit(1);
    }
}

mongoose.connection.on("error", (err) => console.error("MongoDB error: ", err))
mongoose.connection.on("disconnected", () => console.warn("MongoDB disconnected"))