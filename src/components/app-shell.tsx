import type { ReactNode } from "react";
import Link from "next/link";

export type AppNavigationItem = {
  href: string;
  label: string;
};

type AppShellProps = {
  children: ReactNode;
  navigation?: AppNavigationItem[];
};

export function AppShell({ children, navigation = [] }: AppShellProps) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <Link className="brand" href="/" aria-label="Smart Car Service home">
          <span className="brand-mark" aria-hidden="true">SC</span>
          <span className="brand-name">Smart Car Service</span>
        </Link>
        {navigation.length > 0 && (
          <nav className="app-navigation" aria-label="Main navigation">
            {navigation.map(({ href, label }) => (
              <a className="app-navigation-link" href={href} key={href}>
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>
      {children}
    </div>
  );
}

type SurfaceProps = {
  children: ReactNode;
  className?: string;
  id?: string;
};

export function Surface({ children, className = "", id }: SurfaceProps) {
  return (
    <section className={`surface ${className}`.trim()} id={id}>
      {children}
    </section>
  );
}
