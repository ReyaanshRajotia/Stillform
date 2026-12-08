import type { SessionCategory } from '@/domain/content';


/** The eight session categories from the information architecture. */
export const sessionCategories: SessionCategory[] = [
  {
    id: 'evening',
    title: 'Evening',
    blurb: 'Downshift the body before sleep.',
  },
  {
    id: 'recovery',
    title: 'Recovery',
    blurb: 'Restore what training and desk hours take away.',
  },
  {
    id: 'legs',
    title: 'Legs',
    blurb: 'Quads, hamstrings, calves, hip flexors, adductors.',
  },
  {
    id: 'hips',
    title: 'Hips',
    blurb: 'Open and control the joint you sit on all day.',
  },
  {
    id: 'spine',
    title: 'Spine',
    blurb: 'Segmental movement in every direction.',
  },
  {
    id: 'full-body',
    title: 'Full body',
    blurb: 'Head-to-foot restoration in one pass.',
  },
  {
    id: 'dynamic',
    title: 'Dynamic mobility',
    blurb: 'Controlled movement through a full range.',
  },
  {
    id: 'beginner',
    title: 'Beginner friendly',
    blurb: 'Unfamiliar positions made comfortable first.',
  },
];

