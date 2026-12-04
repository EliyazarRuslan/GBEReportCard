'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Portfolio', match: (p: string) => p === '/' || p.startsWith('/vehicle') },
  { href: '/fleet', label: 'Fleet reports', match: (p: string) => p.startsWith('/fleet') },
] as const;

export function NavLinks() {
  const pathname = usePathname() ?? '/';
  return (
    <nav aria-label="Main navigation" className="flex h-full items-stretch gap-1">
      {LINKS.map(link => {
        const active = link.match(pathname);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={`relative flex items-center whitespace-nowrap px-3 text-sm transition-colors duration-150 ${
              active ? 'font-semibold text-ink' : 'text-ink-3 hover:text-ink'
            }`}
          >
            {link.label}
            {active && <span className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-brass" aria-hidden />}
          </Link>
        );
      })}
    </nav>
  );
}
