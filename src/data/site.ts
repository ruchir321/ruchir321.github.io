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
  title: 'Ruchir Attri | Data Science, BI, Risk Analytics & Applied AI',
  description:
    'Portfolio of Ruchir Attri (Toronto, ON): Data Science, Business Intelligence, Risk Analytics, and Applied AI across CIBC, Accenture, and audited public data systems.',
  url: 'https://ruchir321.github.io',
  email: 'ruchir.attri99@gmail.com',
  location: 'Toronto, ON',
  themeColor: 'rgb(244, 243, 238)',
  nav: [
    { label: 'Home', href: '/' },
    { label: 'Projects', href: '/projects/' },
    { label: 'About', href: '/about/' },
    { label: 'Writing', href: '/writing/' },
    { label: 'Resume', href: '/resume/' },
  ] satisfies NavItem[],
  socials: [
    { label: 'GitHub', href: 'https://github.com/ruchir321' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ruchirattri/' },
    { label: 'Email', href: 'mailto:ruchir.attri99@gmail.com' },
  ] satisfies SocialLink[],
} as const;
