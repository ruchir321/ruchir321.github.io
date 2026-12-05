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
  title: 'Ruchir Attri | AI, ML & Data Systems Engineer',
  description:
    'Portfolio of Ruchir Attri, a Toronto-based AI, machine learning, and data systems engineer building agentic LLM workflows, production ML pipelines, and decision analytics.',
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
