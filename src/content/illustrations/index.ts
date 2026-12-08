import type { IllustrationSpec } from '@/domain/content';

import { coreIllustrations } from './core';
import { morningIllustrations } from './morning';
import { movementIllustrations } from './movement';
import { yogaIllustrations } from './yoga';

/** Every published exercise has exactly one spec; enforced by content validation. */
export const illustrations: readonly IllustrationSpec[] = [
  ...coreIllustrations,
  ...movementIllustrations,
  ...morningIllustrations,
  ...yogaIllustrations,
];

export {
  coreIllustrations,
  morningIllustrations,
  movementIllustrations,
  yogaIllustrations,
};
