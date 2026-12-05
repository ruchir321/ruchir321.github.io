export interface NavItem {
  label: string;
  href: string;
}

export interface SocialLink {
  label: string;
  href: string;
}

export const SITE = {
  name: 'Ruchir Attri',
  title: 'Ruchir Attri | AI & Machine Learning Engineer',
  description:
    'Portfolio of Ruchir Attri, an AI and machine learning engineer based in Toronto, ON building agentic systems, NLP pipelines, and production data workflows.',
  url: 'https://ruchir321.github.io',
  email: 'ruchir.attri99@gmail.com',
  location: 'Toronto, ON',
  themeColor: '#0F0F0E',
  nav: [
    { label: 'Home', href: '/' },
    { label: 'Projects', href: '/projects/' },
    { label: 'Resume', href: '/resume/' },
    { label: 'Writing', href: '/writing/' },
    { label: 'Reading', href: '/reading/' },
  ] satisfies NavItem[],
  socials: [
    { label: 'GitHub', href: 'https://github.com/ruchir321' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ruchirattri/' },
    { label: 'Email', href: 'mailto:ruchir.attri99@gmail.com' },
  ] satisfies SocialLink[],
} as const;
