import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../data/site';

export async function GET(context: APIContext) {
  const projects = await getCollection(
    'projects',
    ({ data }) => !data.draft && data.tier === 'flagship',
  );

  const items = projects
    .map((project) => ({
      title: project.data.title,
      description: project.data.summary,
      pubDate: project.data.publishedAt,
      link: `/projects/${project.id}/`,
      categories: ['Project', ...project.data.domains],
    }))
    .sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf());

  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site ?? SITE.url,
    items,
    trailingSlash: true,
    customData: '<language>en-us</language>',
  });
}
