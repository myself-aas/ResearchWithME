/** Extract TOC headings from the same MDX-to-HAST pipeline as the article. */
import { createProcessor } from '@mdx-js/mdx';
import remarkGfm from 'remark-gfm';
import rehypeSlug from 'rehype-slug';
import { toString } from 'hast-util-to-string';
import { visit } from 'unist-util-visit';
import type { Root } from 'hast';

export interface TocEntry {
  id: string;
  text: string;
  level: 2 | 3;
}

export function extractToc(body: string): TocEntry[] {
  const entries: TocEntry[] = [];
  // Run rehype-slug first so duplicate IDs, punctuation, inline markup, and
  // headings of every level are treated exactly as they are by MdxContent.
  const collect = () => (tree: Root) => {
    visit(tree, 'element', (node) => {
      if ((node.tagName === 'h2' || node.tagName === 'h3') && typeof node.properties.id === 'string') {
        entries.push({ id: node.properties.id, text: toString(node), level: node.tagName === 'h2' ? 2 : 3 });
      }
    });
  };
  createProcessor({ remarkPlugins: [remarkGfm], rehypePlugins: [rehypeSlug, collect] }).processSync(body);
  return entries;
}
