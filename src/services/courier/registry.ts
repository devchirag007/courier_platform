import { CourierAdapter } from "../../types/courier.types.js";
import { UnknownCourierError } from "../../types/error.types.js";
import { MockAdapter } from "./mock.adapter.js";
import { UrbaneBoltAdapter } from "./urbanebolt/urbanebolt.adapter.js";

const adapters: CourierAdapter[] = [new MockAdapter(), new UrbaneBoltAdapter()]

const registry = new Map(adapters.map(a => [a.code, a]))

export const getAdapter = (courier: string): CourierAdapter => {
    const adapter = registry.get(courier)

    if (!adapter) {
        throw new UnknownCourierError(courier, Array.from(registry.keys()))
    }

    return adapter
} 