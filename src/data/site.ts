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
  brandCivic: 'TOtheData',
  title: 'Ruchir Attri | Data Science, BI, Risk Analytics & Applied AI',
  description:
    'Portfolio of Ruchir Attri (Toronto, ON): Data Science, Business Intelligence, Risk Analytics, and Applied AI across CIBC, Accenture, and audited public data systems.',
  url: 'https://tothedata.org',
  email: 'ruchir.attri99@gmail.com',
  civicEmail: 'contact@tothedata.org',
  instagram: 'https://www.instagram.com/to.the.data/',
  location: 'Toronto, ON',
  themeColor: 'rgb(244, 243, 238)',
  nav: [
    { label: 'Home', href: '/' },
    { label: 'Projects', href: '/projects/' },
    { label: 'Toronto Atlas', href: '/atlas/' },
    { label: 'About', href: '/about/' },
    { label: 'Writing', href: '/writing/' },
    { label: 'Resume', href: '/resume/' },
  ] satisfies NavItem[],
  civicNav: [
    { label: 'Civic Atlas', href: '/atlas/' },
    { label: '25-Ward Lookup', href: '/wards/' },
    { label: 'STR Towers', href: '/towers/' },
    { label: 'Episodes', href: '/episodes/' },
    { label: 'Methodology', href: '/methodology/' },
  ] satisfies NavItem[],
  socials: [
    { label: 'GitHub', href: 'https://github.com/ruchir321' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ruchirattri/' },
    { label: 'Instagram', href: 'https://www.instagram.com/to.the.data/' },
    { label: 'Email', href: 'mailto:ruchir.attri99@gmail.com' },
  ] satisfies SocialLink[],
} as const;
