interface cacheEntry<T> {
    value: T,
    expiresAt: number
}

export class TtlCache<T> {
    private store = new Map<string, cacheEntry<T>>()

    constructor(private ttlMS: number) { }

    get(key: string): T | null {
        const item = this.store.get(key)
        if (!item) return null

        // cache item is expired
        if (Date.now() > item.expiresAt) {
            this.store.delete(key)
            return null
        }

        return item.value
    }

    set(key: string, value: T): void {
        this.store.set(key, { value, expiresAt: Date.now() + this.ttlMS })
    }

    delete(key: string) {
        this.store.delete(key)
    }

}

