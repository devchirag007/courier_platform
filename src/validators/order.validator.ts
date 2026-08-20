import z from "zod"

const addressSchema = z.object({
    name: z.string().min(1),
    email: z.string().min(1).optional(),
    phone: z.string().min(1),
    addressLine: z.string().min(1),
    city: z.string().min(1),
    state: z.string().min(1),
    pincode: z.string().min(1),

})

const packageDetailsSchema = z.object({
    weightKg: z.number().positive(),
    length: z.number().positive(),
    width: z.number().positive(),
    height: z.number().positive(),
    declaredValue: z.number().nonnegative().optional()
})

export const createOrderSchema = z.object({
    courierPartner: z.string().min(1, "Courier Partner is Required"),
    clientOrderId: z.string().min(1),
    pickupAddress: addressSchema,
    deliveryAddress: addressSchema,
    packageDetails: packageDetailsSchema
}).strict()

export const bulkOrderSchema = z.object({
    orders: z.array(createOrderSchema).min(1, "At least one order is required").max(100, "Maximum 100 orders per batch"),
}).strict();

export const listOrderSchema = z.object({
    cursor: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20)
})

export type BulkOrderBody = z.infer<typeof bulkOrderSchema>;


export type CreateOrderBody = z.infer<typeof createOrderSchema>