import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { EP04 } from '../data/ep04';
import { SITE } from '../data/site';

export async function GET(context: APIContext) {
  const projects = await getCollection(
    'projects',
    ({ data }) => !data.draft && data.tier === 'flagship',
  );
  const writing = await getCollection('writing', ({ data }) => !data.draft);

  const items = [
    ...projects.map((project) => ({
      title: project.data.title,
      description: project.data.summary,
      pubDate: project.data.publishedAt,
      link: `/projects/${project.id}/`,
      categories: ['Project', ...project.data.domains],
    })),
    ...writing.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.publishedAt,
      link: `/writing/${post.id}/`,
      categories: ['Writing', ...post.data.tags],
    })),
    {
      title: `EP04: ${EP04.title}`,
      description: EP04.summary,
      pubDate: new Date(`${EP04.publishedDate}T00:00:00Z`),
      link: `/episodes/${EP04.slug}/`,
      categories: ['Civic Audit', 'Toronto Open Data', EP04.pillar],
    },
  ].sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf());

  const feedSelfUrl = new URL('/rss.xml', context.site ?? SITE.url).toString();

  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site ?? SITE.url,
    xmlns: {
      atom: 'http://www.w3.org/2005/Atom',
    },
    items,
    trailingSlash: true,
    customData: `<language>en-ca</language><atom:link href="${feedSelfUrl}" rel="self" type="application/rss+xml" />`,
  });
}
