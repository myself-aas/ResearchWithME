import type { Root } from 'hast';
import { describe, expect, it } from 'vitest';
import { rehypeTaskLabels } from '@/lib/content/rehype-task-labels';

describe('rehype task list labels', () => {
  it('names disabled checkboxes from their item text without altering other inputs', () => {
    const tree: Root = { type: 'root', children: [{ type: 'element', tagName: 'li', properties: {}, children: [
      { type: 'element', tagName: 'input', properties: { type: 'checkbox', disabled: true }, children: [] },
      { type: 'text', value: ' Check the ' },
      { type: 'element', tagName: 'code', properties: {}, children: [{ type: 'text', value: 'config' }] },
    ] }] };
    rehypeTaskLabels()(tree);
    const list = tree.children[0];
    if (list.type !== 'element' || list.children[0].type !== 'element') throw new Error('unexpected fixture');
    expect(list.children[0].properties.ariaLabel).toBe('Check the config');
    expect(list.children[0].properties.disabled).toBe(true);
  });
});
