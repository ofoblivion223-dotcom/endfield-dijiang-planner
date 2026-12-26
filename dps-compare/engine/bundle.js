/**
 * Types of the bundle that `tools/ef/export.py` builds.
 *
 * The contract between Python and TypeScript rests on one number —
 * `SCHEMA`. If it drifts, the app refuses to read the data instead of
 * silently reading fields wrong.
 */
export const SCHEMA = 48;
export class SchemaError extends Error {
}
/**
 * Checks that this is a bundle of the expected version.
 *
 * A deliberately coarse check: the aim is not to validate every field but
 * to make incompatible data fail at once with a clear message, rather than
 * turn into `undefined` somewhere in the middle of a damage calculation.
 */
export function assertBundle(value) {
    if (typeof value !== 'object' || value === null) {
        throw new SchemaError('the bundle is not an object');
    }
    const bundle = value;
    if (bundle.schema !== SCHEMA) {
        throw new SchemaError(`bundle schema ${String(bundle.schema)}, expected ${SCHEMA}. ` +
            'Rebuild it: python3 tools/ef/export.py');
    }
    for (const key of ['operators', 'weapons', 'gear', 'enemies']) {
        if (typeof bundle[key] !== 'object' || bundle[key] === null) {
            throw new SchemaError(`the bundle has no «${key}» section`);
        }
    }
}
/**
 * Attaches `roster.json` (written next to the bundle by `export.py`) to a
 * loaded bundle. A missing or foreign-schema file leaves the bundle without
 * a roster rather than failing: the app works without one.
 */
export function attachRoster(bundle, payload) {
    if (typeof payload !== 'object' || payload === null)
        return false;
    const file = payload;
    if (file.schema !== SCHEMA || typeof file.roster !== 'object' || file.roster === null)
        return false;
    bundle.roster = file.roster;
    return true;
}
