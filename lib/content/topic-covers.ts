import type { PostMeta, TagSummary } from './types';
import { tagToSlug } from './slug';

/** Prefer a distinct, covered essay for each topic when possible; never invent media. */
export function selectTopicCovers(topics: TagSummary[], posts: PostMeta[]): Array<PostMeta | undefined> {
  const used = new Set<string>();
  return topics.map(topic => {
    const matches = posts.filter(post => post.tags.some(tag => tagToSlug(tag) === topic.slug));
    const post = matches.find(item => item.cover && !used.has(item.slug))
      ?? matches.find(item => item.cover)
      ?? matches.find(item => !used.has(item.slug))
      ?? matches[0];
    if (post) used.add(post.slug);
    return post;
  });
}
