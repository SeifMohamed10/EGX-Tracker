'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/', label: 'Overview' },
  { href: '/chart', label: 'Chart' },
  { href: '/signals', label: 'Signals' },
  { href: '/alerts', label: 'Alerts' },
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/backtest', label: 'Backtest' },
  { href: '/news', label: 'News' },
  { href: '/movers', label: 'Movers' },
]

export default function Nav() {
  const pathname = usePathname()

  return (
    <nav className="nav" aria-label="Main navigation">
      <Link href="/" className="brand">EGX Tracker</Link>
      <div className="navlinks">
        {LINKS.map((link) => {
          const active = pathname === link.href
          return (
            <Link
              key={link.href}
              href={link.href}
              className={active ? 'active' : undefined}
              aria-current={active ? 'page' : undefined}
            >
              {link.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
