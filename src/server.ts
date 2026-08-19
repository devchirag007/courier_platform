import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./db/mongo.js";
import { BulkBatchItem } from "./models/bulkBatch.model.js";
import { Order } from "./models/order.model.js";
import { Token } from "./models/token.model.js";
import { TrackingEvent } from "./models/trackingEvent.model.js";
import { User } from "./models/user.model.js";
import "./workers/bulkOrder.worker.js";

await connectDB()

await Promise.all([Order.init(), TrackingEvent.init(), BulkBatchItem.init(), User.init(), Token.init()])

app.listen(env.PORT, () => {
    console.log(`Server is running on ${env.PORT}`)
})