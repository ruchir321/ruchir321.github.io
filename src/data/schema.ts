import { RESUME } from './resume';
import { SITE } from './site';

export const PORTRAIT_PUBLIC_PATH = '/assets/brand/ruchir-attri-toronto-portrait.jpeg';
export const PORTRAIT_PUBLIC_URL = `${SITE.url}${PORTRAIT_PUBLIC_PATH}`;
export const ORG_LOGO_URL = `${SITE.url}/favicon-192x192.png`;

const personKnowsAbout = RESUME.skills.flatMap((group) => group.keywords);
const personSameAs = Array.from(
  new Set([...RESUME.basics.profiles.map((profile) => profile.url), SITE.instagram]),
);

export function buildPersonEntity() {
  return {
    '@type': 'Person',
    '@id': `${SITE.url}/#person`,
    name: SITE.name,
    jobTitle: RESUME.basics.label,
    url: `${SITE.url}/`,
    email: `mailto:${SITE.email}`,
    image: PORTRAIT_PUBLIC_URL,
    homeLocation: {
      '@type': 'Place',
      name: SITE.location,
    },
    alumniOf: RESUME.education.map((edu) => ({
      '@type': 'CollegeOrUniversity',
      name: edu.institution,
      ...(edu.url ? { sameAs: edu.url } : {}),
    })),
    knowsAbout: personKnowsAbout,
    sameAs: personSameAs,
  };
}

export function buildOrganizationEntity(options?: { founderRefOnly?: boolean }) {
  return {
    '@type': 'Organization',
    '@id': `${SITE.url}/#organization`,
    name: SITE.brandCivic,
    url: `${SITE.url}/`,
    email: SITE.civicEmail,
    logo: ORG_LOGO_URL,
    founder: options?.founderRefOnly
      ? { '@id': `${SITE.url}/#person` }
      : {
          '@type': 'Person',
          '@id': `${SITE.url}/#person`,
          name: SITE.name,
          url: `${SITE.url}/`,
        },
    sameAs: [SITE.instagram, 'https://github.com/ruchir321'],
    description: 'Independent civic open-data project auditing City of Toronto municipal datasets.',
  };
}
