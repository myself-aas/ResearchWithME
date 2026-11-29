import type { SearchDocLite } from '@/lib/content/types';

/**
 * Deterministic starter prompts for an empty thread, derived from the archive
 * itself (the newest essays and the most common tag) rather than hardcoded
 * strings that drift out of date.
 */
export function suggestPrompts(docs: SearchDocLite[]): string[] {
  const latest = docs.slice(0, 2);
  const tagCounts = new Map<string, number>();
  for (const doc of docs) {
    for (const tag of doc.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  const topTag = [...tagCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];

  const prompts: string[] = [];
  if (latest[0]) prompts.push(`Summarise “${latest[0].title}”`);
  if (topTag) prompts.push(`Which essays cover ${topTag}?`);
  if (latest[1]) prompts.push(`What does “${latest[1].title}” argue?`);
  return prompts;
}
