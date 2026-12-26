/**
 * Builds and drafts that come from outside the code: IndexedDB, an imported
 * file. They were written by an older version of the app, by hand, or by
 * someone else, so nothing about their shape is known — and one build
 * without `gear` is enough for the track to throw while rendering, and for the
 * page to stay white after every reload, because the broken state is what the
 * page loads.
 *
 * The rule is the same everywhere: take what is valid, fill the rest from
 * the empty one (`emptyBuild`, `emptyDraft`), drop what cannot stand alone.
 * Fields this file has never heard of are kept as they came: a field added to
 * `Build` later must not vanish from a saved build only because this checker
 * was not updated.
 */
import { emptyBuild } from './build.js';
import { emptyDraft } from './draft.js';
const ACTION_KINDS = ['BA', 'FS', 'FIN', 'DIVE', 'BS', 'CS', 'ULT', 'DODGE', 'WAIT'];
const PROVENANCE = ['profile', 'manual', 'default'];
const GEAR_SLOTS = 4;
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
}
function text(value) {
    return typeof value === 'string' && value !== '';
}
function numberOr(value, fallback) {
    return isNumber(value) ? value : fallback;
}
function gearSlot(value) {
    if (!isRecord(value) || !text(value.key))
        return null;
    return { key: value.key, tier: numberOr(value.tier, 0) };
}
function talentNodes(value) {
    if (!isRecord(value) || !isNumber(value.attribute) || !Array.isArray(value.passive))
        return null;
    if (!value.passive.every(isNumber))
        return null;
    return { attribute: value.attribute, passive: [...value.passive] };
}
function weaponColumns(value) {
    if (!isRecord(value))
        return null;
    const out = {};
    for (const [key, level] of Object.entries(value)) {
        if (level === null || isNumber(level))
            out[key] = level;
    }
    return out;
}
/**
 * Anything that should be a build, as a build; `null` when it is not one.
 *
 * `fallbackKey` is for the places that know the operator from elsewhere (the
 * key a build is stored under): a build without `operatorKey` takes it.
 */
export function normaliseBuild(raw, fallbackKey) {
    if (!isRecord(raw))
        return null;
    const operatorKey = text(raw.operatorKey) ? raw.operatorKey : fallbackKey;
    if (!text(operatorKey))
        return null;
    const base = emptyBuild(operatorKey);
    const skills = isRecord(raw.skills) ? raw.skills : {};
    const provenance = { ...base.provenance };
    if (isRecord(raw.provenance)) {
        for (const [field, source] of Object.entries(raw.provenance)) {
            if (typeof source === 'string' && PROVENANCE.includes(source))
                provenance[field] = source;
        }
    }
    const gear = Array.isArray(raw.gear) ? raw.gear : [];
    const { weaponColumns: columns, talentNodes: nodes, ...rest } = raw;
    const out = {
        ...rest,
        operatorKey,
        level: numberOr(raw.level, base.level),
        elite: numberOr(raw.elite, base.elite),
        potential: numberOr(raw.potential, base.potential),
        skills: {
            basic: numberOr(skills.basic, base.skills.basic),
            battle: numberOr(skills.battle, base.skills.battle),
            combo: numberOr(skills.combo, base.skills.combo),
            ultimate: numberOr(skills.ultimate, base.skills.ultimate),
        },
        weaponKey: text(raw.weaponKey) ? raw.weaponKey : null,
        weaponLevel: numberOr(raw.weaponLevel, base.weaponLevel),
        gear: Array.from({ length: GEAR_SLOTS }, (_, index) => gearSlot(gear[index])),
        provenance,
    };
    const validColumns = weaponColumns(columns);
    if (validColumns)
        out.weaponColumns = validColumns;
    const validNodes = talentNodes(nodes);
    if (validNodes)
        out.talentNodes = validNodes;
    return out;
}
function stringList(value) {
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : null;
}
function draftStep(raw) {
    if (!isRecord(raw) || !text(raw.id) || !text(raw.actor))
        return null;
    if (!ACTION_KINDS.includes(raw.kind))
        return null;
    const { seconds, perfect, ...rest } = raw;
    const out = {
        ...rest,
        id: raw.id,
        actor: raw.actor,
        kind: raw.kind,
        sequence: isNumber(raw.sequence) ? raw.sequence : null,
        optional: raw.optional === true,
        uncertain: raw.uncertain === true,
        note: typeof raw.note === 'string' ? raw.note : null,
        cycle: numberOr(raw.cycle, 1),
    };
    if (isNumber(seconds))
        out.seconds = seconds;
    if (perfect === true)
        out.perfect = true;
    return out;
}
/**
 * Anything that should be a rotation draft, as a draft; `null` when it is
 * not one. A step that is not a step is dropped, the rest of the draft stays.
 */
export function normaliseDraft(raw, fallbackId) {
    if (!isRecord(raw))
        return null;
    const id = text(raw.id) ? raw.id : fallbackId;
    if (!text(id))
        return null;
    const base = emptyDraft();
    const { comboPriority, ultimatesCharged, unlimitedSp, strict, controlled, ...rest } = raw;
    const out = {
        ...rest,
        id,
        title: typeof raw.title === 'string' ? raw.title : base.title,
        team: stringList(raw.team) ?? [],
        variant: typeof raw.variant === 'string' ? raw.variant : null,
        steps: Array.isArray(raw.steps) ? raw.steps.flatMap((step) => draftStep(step) ?? []) : [],
        enemyKey: typeof raw.enemyKey === 'string' ? raw.enemyKey : null,
        origin: typeof raw.origin === 'string' ? raw.origin : null,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
    };
    const priority = stringList(comboPriority);
    if (priority)
        out.comboPriority = priority;
    if (typeof ultimatesCharged === 'boolean')
        out.ultimatesCharged = ultimatesCharged;
    if (typeof unlimitedSp === 'boolean')
        out.unlimitedSp = unlimitedSp;
    if (typeof strict === 'boolean')
        out.strict = strict;
    if (text(controlled))
        out.controlled = controlled;
    return out;
}
/** Saved drafts, by id: the ones that are not drafts are left out. */
export function normaliseDrafts(raw) {
    const out = {};
    if (!isRecord(raw))
        return out;
    for (const [key, value] of Object.entries(raw)) {
        const draft = normaliseDraft(value, key);
        if (draft)
            out[draft.id] = draft;
    }
    return out;
}
/**
 * Saved build variants, by operator key. A variant whose build is not a build
 * is dropped, an operator left with none disappears, and an `active` that
 * names nothing becomes the showcase (`null`).
 */
export function normaliseVariants(raw) {
    const out = {};
    if (!isRecord(raw))
        return out;
    for (const [key, entry] of Object.entries(raw)) {
        if (!isRecord(entry) || !Array.isArray(entry.variants))
            continue;
        const variants = [];
        const seen = new Set();
        for (const item of entry.variants) {
            if (!isRecord(item) || !text(item.id) || seen.has(item.id))
                continue;
            const build = normaliseBuild(item.build, key);
            if (!build)
                continue;
            seen.add(item.id);
            variants.push({
                id: item.id,
                name: text(item.name) ? item.name : item.id,
                build,
                savedAt: typeof item.savedAt === 'string' ? item.savedAt : new Date(0).toISOString(),
            });
        }
        if (variants.length === 0)
            continue;
        const active = typeof entry.active === 'string' && seen.has(entry.active) ? entry.active : null;
        out[key] = { active, variants };
    }
    return out;
}
