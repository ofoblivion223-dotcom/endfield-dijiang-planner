/**
 * A whole rotation, played: parse, split into variants, simulate each with
 * its sensitivity passes, and add up the track's damage.
 *
 * `run.ts` turns bundle data into simulation options; this file is the walk
 * the callers used to write themselves around it. The CLI (`sim.ts`) and the
 * MCP server (`mcp/`) both print what this returns, so they cannot drift on
 * which team, which builds or which verdicts a rotation gets. The app's
 * track (`app/src/track.ts`) wires the same calls in the same order:
 * `teamWithBuilds` is its `teamFor`, and `potentialOf` its `potentialFor`.
 */
import { showcaseBuild } from './build.js';
import { openedBy } from './messages.js';
import { buildAliases, parseRot } from './rot.js';
import { reactionBonusFor, rosterPotential, simModifiersFor, simulateVariant, targetFor } from './run.js';
import { spAt, splitVariants, teamFromRoster } from './simulate.js';
import { refusedDamage, trackDamage } from './trackDamage.js';
/**
 * The squad in team-position order (`teamFromRoster`), with level, elite and
 * skill levels taken from `builds` where one is given. Operators without a
 * build keep what the roster says, or the starter build's skills without
 * one: the levels `showcaseBuild` computes their damage at.
 */
export function teamWithBuilds(bundle, order, steps, builds = {}) {
    const team = teamFromRoster(bundle, order, steps);
    for (const member of team.values()) {
        const build = builds[member.key];
        if (!build)
            continue;
        member.level = build.level;
        member.elite = build.elite;
        member.skills = build.skills;
    }
    return team;
}
/** Potential for the effects layer: the given build first, then the roster, else 0. */
export function potentialOf(bundle, builds = {}) {
    const roster = rosterPotential(bundle);
    return (key) => builds[key]?.potential ?? roster(key);
}
/** Plays every variant of a rotation the way the app's track does. */
export function playRotation(bundle, source, options = {}) {
    const rotation = typeof source === 'string' ? parseRot(source, buildAliases(bundle)) : source;
    const builds = options.builds ?? {};
    const buildOf = (key) => builds[key] ?? showcaseBuild(key, bundle);
    const potential = potentialOf(bundle, builds);
    const enemyKey = options.enemyKey && bundle.enemies[options.enemyKey] ? options.enemyKey : null;
    const target = targetFor(bundle, enemyKey, options.dummyClass ?? null);
    const variants = splitVariants(rotation.steps).map((part) => {
        const team = teamWithBuilds(bundle, rotation.team, part.steps, builds);
        const run = simulateVariant(bundle, part.steps, team, {
            target,
            priority: rotation.priority,
            controlled: rotation.controlled ?? null,
            // The rotation's own `ultimates:` and `sp:` lines, as the app reads them.
            ultimatesCharged: rotation.ultimatesCharged ?? false,
            unlimitedSp: rotation.unlimitedSp ?? false,
            strict: options.strict ?? rotation.strict ?? false,
            reactionBonus: reactionBonusFor(bundle, team, potential),
            modifiers: simModifiersFor(bundle, team, potential, buildOf),
        });
        const damage = trackDamage(bundle, { frames: run.result.frames, length: run.result.real, team: [...team.keys()], target }, buildOf, enemyKey);
        const played = run.result.frames.map((frame) => {
            const trigger = openedBy(frame.verdicts.get(`${frame.step.index}:trigger`));
            const applies = frame.verdicts.get(`${frame.step.index}:applies`);
            return {
                frame,
                step: frame.step,
                at: frame.world,
                sp: frame.sp,
                problems: frame.problems,
                ...(trigger ? { openedBy: trigger } : {}),
                ...(applies ? { applies } : {}),
            };
        });
        const skippedRows = run.result.skipped.map((item) => ({
            frame: null,
            step: item.step,
            at: item.at,
            sp: spAt(run.result.spTimeline, item.at, run.result.regen),
            problems: [],
            skipped: item.reason,
        }));
        // In the order of the file: a skipped step stands where it was written.
        const position = new Map(part.steps.map((step, index) => [step.index, index]));
        const refusedRows = run.result.notPlayed.map((item) => ({
            frame: null,
            step: item.step,
            at: item.at,
            sp: spAt(run.result.spTimeline, item.at, run.result.regen),
            problems: [item.reason],
        }));
        const timeline = [...played, ...skippedRows, ...refusedRows].sort((a, b) => (position.get(a.step.index) ?? 0) - (position.get(b.step.index) ?? 0));
        const skipped = run.result.skipped.map((item) => ({ code: 'stepSkippedOptional', step: item.step.index, reason: item.reason }));
        const fragile = run.fragile.map((key) => ({
            key,
            passes: run.passes.map((pass) => ({ scale: pass.scale, verdict: pass.verdicts.get(key) })),
        }));
        return {
            variant: part.variant,
            steps: part.steps,
            team,
            run,
            damage,
            timeline,
            skipped,
            refused: refusedDamage(run.result.frames, damage),
            fragile,
        };
    });
    return { rotation, target, buildOf, variants };
}
