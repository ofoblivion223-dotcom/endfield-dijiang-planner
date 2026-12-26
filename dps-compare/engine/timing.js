/**
 * Time on the rotation track.
 *
 * Most durations now come from the client's frames (`basic_attacks.json`:
 * chains, skill windows, hits). What is left here — `timings.yaml` — is the
 * nominal fallback for what the frames do not give: a finisher, a dive, a
 * dodge, an operator without frames. The module is built so that a nominal
 * value never turns into false precision.
 *
 * TWO CLOCKS
 * ----------
 * The engine keeps two clocks, `world` (buffs, debuffs and cooldowns expire
 * by it) and `real` (damage per second is counted by it), for the case that
 * buff timers froze during an animation. Measured: nothing freezes,
 * ultimates included (measurements, #16), so `freezes_timers` in the YAML is
 * empty and today the two clocks always advance together. An action marked
 * `freezesTimers` would NOT freeze timers in the current code: the flag only
 * keeps hits in flight from landing at the end of that step (`simulate.ts`,
 * the end-of-step landing). A real freeze needs its own implementation; the
 * flag is kept so the data can name the action when one turns up.
 *
 * VERDICT FRAGILITY
 * -----------------
 * Instead of pretending the second is right, the engine runs the track
 * several times with the nominal durations multiplied. Client frames are
 * not scaled: scaling one number and not the next moved events across
 * presses and made noise. A verdict that does not change between runs holds
 * whatever the unknown timings are; one that flips is marked fragile and
 * needs a measurement.
 */
/**
 * Actions that are not a skill: a dodge and a pause. They take time on the
 * track — SP regenerates, debuffs run out — and do nothing else, apart from
 * the SP of a perfect dodge.
 */
export const FILLER_KINDS = new Set(['DODGE', 'WAIT']);
export const FALLBACK_TIMINGS = {
    meta: { measured: false, note: 'built-in values: timings.yaml did not load' },
    defaults: { BA: 1, FS: 1, FIN: 1, DIVE: 1, BS: 1, CS: 1, ULT: 1, DODGE: 1, WAIT: 0 },
    freezesTimers: {},
    sensitivity: [0.5, 1, 2],
    overrides: {},
};
/**
 * How long an action lasts, when the client's frames do not say.
 * `scale` is the multiplier for the fragility check: only these nominal
 * values are scaled (ENGINE_CORE_PLAN.md, §3.6).
 */
export function durationOf(timings, kind, operator, skillType, scale = 1) {
    const override = timings.overrides[`${operator}: ${skillType}`];
    const base = override ?? timings.defaults[kind] ?? 1;
    return base * scale;
}
/** Whether timers freeze for the duration of this action. */
export function freezesTimers(timings, kind) {
    return timings.freezesTimers[kind] ?? false;
}
