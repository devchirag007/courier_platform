export class AppError extends Error {
    constructor(message: string, public statusCode: number, public errorCode: string, public details?: unknown) {
        super(message)
        this.name = this.constructor.name
    }
}

export class OrderNotFoundError extends AppError {
    constructor(orderId: string) {
        super(`Order not found for ${orderId}`, 404, "ORDER_NOT_FOUND")
    }
}

export class ValidationError extends AppError {
    constructor(details: unknown) {
        super("Validation Failed", 400, "VALIDATION_ERROR", details)
    }
}

export class ConflictError extends AppError {
    constructor(message: string, details?: unknown) {
        super(message, 409, "CONFLICT_ERROR", details)
    }
}

export class UnauthorizedError extends AppError {
    constructor() {
        super("Unauthorized Error", 401, "UNAUTHORIZED_ERROR")
    }
}

export class UnknownCourierError extends AppError {
    constructor(courier: string, supported: string[]) {
        super(`${courier} not supported`, 400, "UNKNOWN_COURIER", supported)
    }
}

export class CourierError extends AppError {
    constructor(message: string, details?: unknown) {
        super(message, 502, "COURIER_ERROR", details)
    }
}

export class NotFoundError extends AppError {
    constructor(resource: string, id: string) {
        super(`${resource} not found: ${id}`, 404, "NOT_FOUND")
    }
}

export class DuplicateResourceError extends AppError {
    constructor(message: string, details?: unknown) {
        super(message, 409, "DUPLICATE_RESOURCE", details)
    }
} 