// Looking up a render preset by name, the same way in every backend.
import { QUALITIES } from "./constants.js";
import { logMessage } from "./log.js";
const warned = new Set();
/** The preset called `name`, or undefined (with a warning, once per name) when there is none. */
export function findQuality(name) {
    if (!name)
        return undefined;
    if (Object.hasOwn(QUALITIES, name))
        return QUALITIES[name];
    if (!warned.has(name)) {
        warned.add(name);
        logMessage("WARNING", `[ecmanim] There is no quality "${name}", so it is ignored. The names are ${Object.keys(QUALITIES).join(", ")}.`);
    }
    return undefined;
}
/** The preset called `name`, or `medium`. */
export function qualityOrMedium(name) {
    return findQuality(name) ?? QUALITIES.medium;
}
//# sourceMappingURL=quality.js.map