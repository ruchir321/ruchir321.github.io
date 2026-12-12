import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { CIVIC_HEARTBEAT_PAGE } from '../../data/home';
import { SITE } from '../../data/site';

export async function GET(context: APIContext) {
  const issues = (await getCollection('civicHeartbeat', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf(),
  );

  return rss({
    title: `Toronto Civic Heartbeat | ${SITE.name}`,
    description: CIVIC_HEARTBEAT_PAGE.intro,
    site: context.site ?? SITE.url,
    items: issues.map((issue) => ({
      title: `Issue ${String(issue.data.issueNumber).padStart(2, '0')}: ${issue.data.title}`,
      description: issue.data.description,
      pubDate: issue.data.publishedAt,
      link: `/civic-heartbeat/${issue.id}/`,
      categories: ['Civic Heartbeat', ...issue.data.tags],
    })),
    trailingSlash: true,
    customData: '<language>en-ca</language>',
  });
}
