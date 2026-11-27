'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BrainCircuit, Home, BookOpen, Rocket, GitBranch, Target, BarChart3,
  Swords, Bug
} from 'lucide-react';

const mainNav = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/learn', label: 'Learn', icon: BookOpen },
  { href: '/playground', label: 'Playground', icon: Rocket },
  { href: '/patterns', label: 'Patterns', icon: GitBranch },
  { href: '/practice', label: 'Practice', icon: Target },
  { href: '/progress', label: 'Progress', icon: BarChart3 },
];

const playgroundLabs = [
  { href: '/playground', label: 'Interactive Studio', icon: Rocket },
  { href: '/playground/race', label: 'Algorithm Race', icon: Swords },
  { href: '/playground/debugger', label: 'Visual Debugger', icon: Bug },
];

export function SidebarNav() {
  const pathname = usePathname();
  const isPlayground = pathname?.startsWith('/playground');

  return (
    <aside className="sidebar">
      <Link className="sidebar-brand" href="/">
        <span className="logo-icon"><BrainCircuit size={20} /></span>
        <span>AlgoMentor <b>AI</b></span>
      </Link>

      <nav>
        {mainNav.map(item => {
          const Icon = item.icon;
          const isActive = item.href === '/'
            ? pathname === '/'
            : (item.href === '/playground' ? pathname === '/playground' : pathname?.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={isActive ? 'active' : ''}
            >
              <Icon size={17} /> {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Dedicated Labs section when inside playground — no duplicate Visualizer link */}
      {isPlayground && (
        <>
          <div className="sidebar-section">Playground Labs</div>
          <nav className="sidebar-submenu">
            {playgroundLabs.map(item => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={isActive ? 'active' : ''}
                >
                  <Icon size={14} /> {item.label}
                </Link>
              );
            })}
          </nav>
        </>
      )}

      <div className="sidebar-footer">
        <div style={{ color: '#c3c9d7', fontSize: '13px' }}>
          <span className="status-dot" /> Demo Mode Active
        </div>
        <small>Interactive visualizers and voice guidance run client-side without API keys.</small>
      </div>
    </aside>
  );
}
