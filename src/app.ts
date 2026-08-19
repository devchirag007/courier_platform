import express from "express"
import { errorHandler } from "./middlewares/errorHandler.middleware.js"
import { requestLogger } from "./middlewares/requestLogger.middleware.js"
import orderRouter from "./routes/order.routes.js"
import authRouter from "./routes/auth.routes.js"

const app = express()

app.use(express.json())
app.use(requestLogger)

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Courier Platform is up and running"
    })
})

app.use("/api/v1/auth", authRouter)
app.use("/api/v1/orders", orderRouter)

app.use(errorHandler)

export default app