import type { WorldSpec } from '../content/types';

/** The same islands and bridges, arranged tall instead of wide so they are bigger on a phone. */
export function phoneLayout(world: WorldSpec): WorldSpec {
  return { ...world, islands: world.islands.map((i) => ({ ...i, position: i.phonePosition ?? i.position, label: i.phoneLabel ?? i.label })) };
}
