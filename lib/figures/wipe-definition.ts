import WipeCompare from '@/components/library/WipeCompare';
import { WIPE_COMPARE_FIXTURE } from './fixtures/wipe-compare';
import type { FigureComponent, FigureDefinition } from './registry';

/** Shared registry entry; landing imports only this figure, not the full gallery. */
export const WIPE_COMPARE_DEFINITION = {
    toolName: 'show_wipe_compare',
    mdxName: 'WipeCompare',
    title: 'Wipe compare',
    archetype: 'drag-wipe-comparison',
    blurb: 'A draggable vertical boundary wipes between two full fields — direct manipulation of a viewport split.',
    status: 'library',
    posts: [],
    component: WipeCompare as FigureComponent,
    defaults: { ...WIPE_COMPARE_FIXTURE },
    keywords: ['wipe', 'before and after', 'compare two', 'boundary', 'side by side'],
  } as const satisfies FigureDefinition;
