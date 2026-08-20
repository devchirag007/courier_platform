export const isDuplicateKeyError = (err: unknown): boolean => {
    return typeof err === "object" && err !== null && (err as any).code === 11000
}

