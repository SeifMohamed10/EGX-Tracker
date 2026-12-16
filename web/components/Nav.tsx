'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { usePersistentState } from '@/lib/local'
import Logo from '@/components/Logo'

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
  const [theme, setTheme] = usePersistentState<'dark' | 'light'>('egx.theme.v1', 'dark')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return (
    <nav className="nav" aria-label="Main navigation">
      <Link href="/" className="brand-link" aria-label="EGX Tracker home">
        <Logo />
      </Link>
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
      <button
        type="button"
        className="theme-toggle"
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      >
        {theme === 'dark' ? 'Light mode' : 'Dark mode'}
      </button>
    </nav>
  )
}
