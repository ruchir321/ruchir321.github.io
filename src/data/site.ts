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
    'Portfolio of Ruchir Attri, a Toronto-based AI, ML, and data systems engineer building agentic LLM workflows, MCP tool servers, and production ML pipelines.',
  url: 'https://ruchir321.github.io',
  email: 'ruchir.attri99@gmail.com',
  location: 'Toronto, ON',
  themeColor: '#FDFCFA',
  nav: [
    { label: 'Home', href: '/' },
    { label: 'Projects', href: '/projects/' },
    { label: 'Writing', href: '/writing/' },
    { label: 'Civic Heartbeat', href: '/civic-heartbeat/' },
    { label: 'Resume', href: '/resume/' },
  ] satisfies NavItem[],
  socials: [
    { label: 'GitHub', href: 'https://github.com/ruchir321' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ruchirattri/' },
    { label: 'Email', href: 'mailto:ruchir.attri99@gmail.com' },
  ] satisfies SocialLink[],
} as const;
