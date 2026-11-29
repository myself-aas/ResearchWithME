import type { Element, Root } from 'hast';
import { toString } from 'hast-util-to-string';
import { visit } from 'unist-util-visit';

/** GFM task-list inputs are disabled, but their status still needs a name. */
export function rehypeTaskLabels() {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element) => {
      if (node.tagName !== 'li') return;
      const checkbox = node.children.find((child): child is Element => child.type === 'element' && child.tagName === 'input' && child.properties.type === 'checkbox');
      if (!checkbox) return;
      const label = toString(node).replace(/\s+/g, ' ').trim();
      if (label) checkbox.properties.ariaLabel = label;
    });
  };
}
