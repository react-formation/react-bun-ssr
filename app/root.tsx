import { useEffect, useState } from 'react';
import { Link, Outlet, useRequestUrl, useRouter } from 'react-bun-ssr/route';
import DocsSearch, { openDocsSearch } from './components/docs-search';
import { SITE_NAME } from './lib/site';
import { initGoogleAnalytics, trackPageView } from './lib/google-analytics';
import styles from './root.module.css';

export default function RootLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const url = useRequestUrl();
  const isActive = (path: string): boolean => path === '/docs'
    ? url.pathname.startsWith('/docs')
    : url.pathname === path || url.pathname.startsWith(`${path}/`);
  const router = useRouter();
  router.onNavigate((nextUrl) => {
    trackPageView(nextUrl);
    setMenuOpen(false);
  });

  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      return;
    }
    initGoogleAnalytics();
  }, []);

  const handleSearchClick = (): void => {
    openDocsSearch();
  };

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <header className={styles.topbar} onKeyDown={event => {
        if (event.key === 'Escape') setMenuOpen(false);
      }}>
        <div className={styles.topbarInner}>
          <Link className={styles.brand} to="/">
            <img
              className={styles.brandLogo}
              src="/logo.svg"
              alt=""
              width={32}
              height={32}
            />
            <span className={styles.brandText}>
              <strong>react-bun-ssr</strong>
              <small>Bun-native SSR framework</small>
            </span>
          </Link>

          <button
            type="button"
            className={styles.menuToggle}
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
            onClick={() => setMenuOpen(open => !open)}
          >
            <span className={styles.menuIcon} aria-hidden="true"><i /><i /></span>
            <span>{menuOpen ? 'Close' : 'Menu'}</span>
          </button>

          <div className={`${styles.actions}${menuOpen ? ` ${styles.actionsOpen}` : ''}`}>
            <nav id="main-navigation" className={styles.topnav} aria-label="Main navigation">
              <Link to="/docs" aria-current={isActive('/docs') ? 'page' : undefined} onClick={() => setMenuOpen(false)}>Docs</Link>
              <Link to="/examples" aria-current={isActive('/examples') ? 'page' : undefined} onClick={() => setMenuOpen(false)}>Examples</Link>
              <Link to="/benchmarks" aria-current={isActive('/benchmarks') ? 'page' : undefined} onClick={() => setMenuOpen(false)}>Benchmarks</Link>
              <Link to="/blog" aria-current={isActive('/blog') ? 'page' : undefined} onClick={() => setMenuOpen(false)}>Journal</Link>
              <Link to="/roadmap" aria-current={isActive('/roadmap') ? 'page' : undefined} onClick={() => setMenuOpen(false)}>Roadmap</Link>
            </nav>

            <button
              type="button"
              className={styles.searchButton}
              onClick={handleSearchClick}
            >
              <span>Search</span>
              <kbd>⌘K</kbd>
            </button>
          </div>
        </div>
      </header>
      <Outlet />
      <DocsSearch />
      <footer className={styles.siteFooter}>
        <div className={styles.siteFooterInner}>
          <div className={styles.footerBrand}>
            <Link className={styles.footerLogo} to="/">
              <img src="/logo.svg" alt="" width={30} height={30} />
              <span>react-bun-ssr</span>
            </Link>
            <p className={styles.siteFooterCopy}>A small, capable foundation for React on Bun.</p>
          </div>
          <div className={styles.footerLinks}>
            <nav className={styles.siteFooterNav} aria-label="Explore">
              <Link to="/docs">Documentation</Link>
              <Link to="/examples">Examples</Link>
              <Link to="/blog">Journal</Link>
            </nav>
            <nav className={styles.siteFooterNav} aria-label="Project">
              <Link to="/benchmarks">Benchmarks</Link>
              <Link to="/roadmap">Roadmap</Link>
              <a href="https://github.com/react-formation/react-bun-ssr">GitHub</a>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function head() {
  return (
    <>
      <title>{SITE_NAME}</title>
      <meta name="description" content="A small, capable React framework built for Bun. Explore file-based routing, streaming SSR, loaders, actions, and markdown routes." />
      <meta
        name="google-site-verification"
        content="sI7GYFWWtoQhNipsdQncDKnJiehzPk8prWjj3H7zFJU"
      />

      <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      <link rel="shortcut icon" href="/favicon.svg" />
      <link rel="stylesheet" href="/app.css" />
    </>
  );
}

export function NotFound() {
  return (
    <main id="main-content" tabIndex={-1} className={styles.singleMain}>
      <section className={styles.card}>
        <p className={styles.kicker}>404</p>
        <h1>Page not found.</h1>
        <p>The requested route does not exist in the current site map.</p>
        <div className={styles.cardLinks}>
          <Link to="/blog">Open the blog</Link>
          <Link to="/docs">Open documentation</Link>
        </div>
      </section>
    </main>
  );
}

export function ErrorBoundary() {
  return (
    <main id="main-content" tabIndex={-1} className={styles.singleMain}>
      <section className={styles.card}>
        <p className={styles.kicker}>500</p>
        <h1>Something failed while rendering this page.</h1>
        <p>
          Check the server logs, then reload the request or open another guide.
        </p>
      </section>
    </main>
  );
}
