/**
 * Combo triggers: what a rotation step is actually enabled by.
 *
 * This is the point of the whole `.rot` notation. A rotation in Endfield is
 * not a list of actions but a **dependency**: combo skills only fire on their
 * own trigger, and somebody earlier in the chain has to provide it. Chen's
 * combo needs the enemy to be Vulnerable; Mi Fu's needs three stacks;
 * Pogranichnik's needs a Crush or Breach to have consumed them.
 *
 * The text analysis stays in Python. `synergy.py` and `rotation.py` already
 * read the skill descriptions with regexes, and a second implementation of
 * that in TypeScript would drift from the first exactly the way two damage
 * formulas would. What the bundle carries is the **result**: who applies
 * which term, what each term implies, and the requirement groups of every
 * combo trigger.
 */
import { isStackTerm } from './status.js';
export const EMPTY_SYNERGY = { applies: {}, implications: {}, comboTriggers: {} };
/**
 * Records a term and everything that follows from it.
 *
 * Recursive because implications chain: Lift gives Vulnerable, and both are
 * Physical Status. The `seen` guard exists because the glossary is a graph,
 * not a tree, and it does contain cycles.
 */
export function provide(provided, synergy, term, step, seen = new Set()) {
    if (seen.has(term))
        return;
    seen.add(term);
    if (!provided.has(term))
        provided.set(term, step);
    for (const implied of synergy.implications[term] ?? []) {
        provide(provided, synergy, implied, step, seen);
    }
}
/** Everything a given skill puts on the target, including implications. */
export function applySkill(provided, synergy, operatorKey, skill, step, 
/** Terms the skill does not apply this time, e.g. lost to a slot condition. */
exclude = new Set()) {
    if (!skill)
        return [];
    const applied = [];
    for (const [term, skills] of Object.entries(synergy.applies[operatorKey] ?? {})) {
        if (exclude.has(term))
            continue;
        if (skills.includes(skill.name)) {
            provide(provided, synergy, term, step);
            applied.push(term);
        }
    }
    return applied;
}
/**
 * The perfect-timing entry (`Synergy.perfect`) a press of this skill can use:
 * the skill has one, and the press is its sequence or the whole cast.
 * `null` — nothing in the press depends on timing. The engine and the
 * track's `!` checkbox read the same rule.
 */
export function perfectEntryFor(synergy, operatorKey, skillName, sequence) {
    const entry = synergy.perfect?.[operatorKey]?.[skillName];
    if (!entry)
        return null;
    return entry.sequence == null || sequence == null || sequence === entry.sequence ? entry : null;
}
/** Nothing missing, nothing forbidden in the way, the stance and the device are up. */
export function isOpen(check) {
    return check.missing.length === 0 && check.present.length === 0 && !check.outOfStance && !check.noDevice;
}
/**
 * Checks a combo skill's trigger against what is already on the target.
 *
 * An operator with no recorded trigger comes back as `trigger: null` and no
 * complaints: absence of a parsed trigger means we could not read it, not
 * that the skill is free to cast. Saying "fine" there would be inventing.
 */
export function checkTrigger(synergy, operatorKey, provided, live) {
    const parsed = synergy.comboTriggers[operatorKey] ?? null;
    // A trigger with nothing parsed out of it — "when the controlled operator
    // is attacked" — is as unread as a missing one: the track cannot see the
    // event, and an empty condition must not read as "always open".
    const trigger = parsed && (parsed.on || parsed.groups.length > 0) ? parsed : null;
    if (!trigger)
        return { trigger: null, satisfiedBy: [], missing: [], present: [] };
    const satisfiedBy = [];
    const missing = [];
    // «Consumed or absorbed»: an absorption after this combo's last cast, and
    // later than the latest consumption, is the event that opened it.
    const absorbedHit = (term) => {
        if (!live?.absorbed || !trigger.consumed || !trigger.absorbed)
            return null;
        const event = live.absorbed.get(term);
        if (!event || event.step <= live.lastCast || event.step <= (live.consumedAt.get(term) ?? 0))
            return null;
        return { term, step: event.step, absorbedBy: event.by };
    };
    const hitOf = (term) => {
        if (live && isStackTerm(term)) {
            // «Stacks consumed» is an event: it opens the combo once, and only
            // if it happened after this combo was last cast.
            if (trigger.consumed) {
                const at = live.consumedAt.get(term);
                return at !== undefined && at > live.lastCast ? at : null;
            }
            // «Has 3 or more stacks» is a state: what stands on the target NOW,
            // not whether it was ever applied.
            const count = live.count(term);
            if (count !== null) {
                const min = trigger.min?.[term];
                if (count >= (min ?? 1))
                    return live.latest.get(term) ?? provided.get(term) ?? 0;
                // Without a threshold the trigger is the application itself: Heat on
                // Electric turns into Combustion at once, no stacks stay, and Rossi's
                // combo still opens (measurements, #4, 2026-10-28).
                const at = live.latest.get(term);
                return min === undefined && at !== undefined && at > live.lastCast ? at : null;
            }
        }
        if (live && trigger.orConsumed) {
            const at = live.consumedAt.get(term);
            if (at !== undefined && at > live.lastCast)
                return at;
        }
        // «When the Arts Reaction or Originium Crystals … is consumed» (Alesh):
        // a consumed debuff is an event like consumed stacks — the latest one,
        // after this combo's last cast, not the first ever. A term that is never
        // consumed (Pogranichnik's «Crush or Breach consumes …») is not affected.
        if (live && trigger.consumed && !isStackTerm(term) && live.consumedAt.has(term)) {
            const at = live.consumedAt.get(term);
            return at > live.lastCast ? at : null;
        }
        // A timed debuff that is gone: with an action trigger the condition is
        // read at the action — Lifeng's Final Strike on an expired Physical
        // Susceptibility opens nothing. Without one the application itself is
        // the event (measurements, #4): Estella's Solidification, shattered at
        // once, still opens her combo. A «consumed» trigger wants it gone anyway.
        if (!trigger.consumed && live?.active?.(term) === false) {
            const at = live.latest.get(term);
            return !trigger.on && at !== undefined && at > live.lastCast ? at : null;
        }
        // A term applied again after this combo's last cast: that application is
        // the moment, not the first one ever — Estella's «when an enemy suffers
        // Solidification» opens on the second Solidification of a cycle.
        if (live && provided.has(term)) {
            const at = live.latest.get(term);
            if (at !== undefined && at > live.lastCast)
                return at;
        }
        return provided.has(term) ? provided.get(term) : null;
    };
    // An action trigger: the Final Strike (or another operator's combo) is the
    // event, and it has to come after this combo's last cast. The groups stay
    // the condition on the target.
    if (trigger.on && live?.strikes) {
        const kinds = trigger.on.split('|');
        const latest = (kind) => {
            if (kind !== 'CS')
                return live.strikes.get(kind) ?? 0;
            let at = 0;
            for (const [key, step] of live.strikes) {
                if (key.startsWith('CS:') && key !== `CS:${operatorKey}`)
                    at = Math.max(at, step);
            }
            return at;
        };
        const at = Math.max(0, ...kinds.map(latest));
        const term = kinds.includes('CS')
            ? 'Combo Skill'
            : kinds.includes('STG')
                ? 'Staggered or Stagger Node'
                : kinds.includes('FIN')
                    ? 'Final Strike or Finisher'
                    : 'Final Strike';
        if (at > live.lastCast)
            satisfiedBy.push({ term, step: at });
        else
            missing.push([term]);
    }
    // The device as it stands: a Lift that landed before it was stuck opens nothing.
    const device = trigger.device && live?.device ? live.device() : undefined;
    const noDevice = device === null ? trigger.device : undefined;
    for (const group of trigger.groups) {
        let hit = null;
        for (const term of group) {
            if (device && (live?.appliedAt?.(term) ?? -Infinity) < device.at - 1e-9)
                continue;
            const absorbed = absorbedHit(term);
            const step = absorbed ? null : hitOf(term);
            if (absorbed || step !== null) {
                hit = absorbed ?? { term, step: step };
                break;
            }
        }
        if (hit)
            satisfiedBy.push(hit);
        else
            missing.push(group);
    }
    // Only live counts can tell that a stack is NOT there; "was it ever
    // provided" cannot, so without them the condition is not judged.
    const present = live ? (trigger.absent ?? []).filter((term) => (live.count(term) ?? 0) > 0) : [];
    const outOfStance = trigger.while && live?.inStance && !live.inStance(trigger.while) ? trigger.while : undefined;
    return { trigger, satisfiedBy, missing, present, ...(outOfStance ? { outOfStance } : {}), ...(noDevice ? { noDevice } : {}) };
}
