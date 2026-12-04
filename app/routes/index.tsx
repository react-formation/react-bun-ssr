import { Link } from 'react-bun-ssr/route';
import { SITE_NAME } from '../lib/site';
import styles from './index.module.css';

const foundations = [
  {
    number: '01',
    title: 'Routes that stay close to your code',
    description: 'Pages, APIs, layouts, and middleware come together in a route tree that is easy to follow.',
    href: '/docs/routing/file-based-routing',
    label: 'Explore routing',
  },
  {
    number: '02',
    title: 'Data that follows the request',
    description: 'Loaders and actions keep reads, mutations, and their UI states in one clear flow.',
    href: '/docs/data/loaders',
    label: 'See data patterns',
  },
  {
    number: '03',
    title: 'HTML that arrives as it is ready',
    description: 'Stream server-rendered pages, defer slower data, and keep navigation feeling natural.',
    href: '/docs/rendering/streaming-deferred',
    label: 'Understand streaming',
  },
];

export default function HomePage() {
  return (
    <main id="main-content" tabIndex={-1} className={styles.home}>
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}><span aria-hidden="true" /> React, with Bun at the core</p>
          <h1 id="home-title">A clearer way to build <span>React on Bun.</span></h1>
          <p className={styles.lead}>
            Server-rendered apps with file-based routes, streaming, and thoughtful defaults.
            Everything runs on Bun, from local development to production.
          </p>
          <div className={styles.actions}>
            <Link className={styles.primaryCta} to="/docs/start/quick-start">Build your first app <span aria-hidden="true">↗</span></Link>
            <Link className={styles.secondaryCta} to="/docs">Explore the docs</Link>
          </div>
          <p className={styles.compatibility}>Open source <span aria-hidden="true">·</span> React 19 <span aria-hidden="true">·</span> Bun 1.3.14+</p>
        </div>

        <div className={styles.visual} role="img" aria-label="A route tree flowing through loaders into a streamed page">
          <div className={styles.visualGlow} aria-hidden="true" />
          <div className={styles.flowLabel}><span className={styles.liveDot} /> ONE REQUEST, CLEAR FLOW</div>
          <div className={styles.flow}>
            <div className={`${styles.flowNode} ${styles.routeNode}`}>
              <span className={styles.nodeIcon} aria-hidden="true">⌘</span>
              <span><small>ROUTE</small><strong>app/routes/tasks.tsx</strong></span>
              <span className={styles.nodeArrow} aria-hidden="true">→</span>
            </div>
            <div className={`${styles.flowNode} ${styles.dataNode}`}>
              <span className={styles.nodeIcon} aria-hidden="true">↳</span>
              <span><small>LOADER</small><strong>Fetch the right data</strong></span>
              <span className={styles.nodeArrow} aria-hidden="true">→</span>
            </div>
            <div className={`${styles.flowNode} ${styles.pageNode}`}>
              <span className={styles.nodeIcon} aria-hidden="true">◫</span>
              <span><small>RESPONSE</small><strong>Stream HTML to the web</strong></span>
              <span className={styles.readyMark} aria-hidden="true">✓</span>
            </div>
          </div>
          <div className={styles.visualFoot}><span>One route tree</span><span className={styles.visualLine} /><span>From request to response</span></div>
        </div>
      </section>

      <section className={styles.foundation} aria-labelledby="foundation-title">
        <div className={styles.sectionHeading}>
          <div><p className={styles.eyebrow}>The foundation</p><h2 id="foundation-title">A whole app, without the extra layers.</h2></div>
          <p>Keep the parts of server-rendered React connected, from the first route to the final response.</p>
        </div>
        <div className={styles.foundationGrid}>
          {foundations.map((item) => (
            <article key={item.number} className={styles.foundationCard}>
              <span className={styles.cardNumber}>{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <Link to={item.href}>{item.label}<span aria-hidden="true"> →</span></Link>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.start} aria-labelledby="start-title">
        <div className={styles.startCopy}>
          <p className={styles.eyebrow}>Start with the familiar</p>
          <h2 id="start-title">From an empty folder to a running app.</h2>
          <p>Scaffold a working project, open a route, and keep building with the same runtime in development and production.</p>
          <Link className={styles.textLink} to="/docs/start/installation">Read the installation guide <span aria-hidden="true">→</span></Link>
        </div>
        <div className={styles.terminal} aria-label="Terminal commands to start a new app">
          <div className={styles.terminalBar}><span aria-hidden="true"><i /><i /><i /></span><span>Terminal</span><span>bash</span></div>
          <pre><code><span className={styles.prompt}>$</span> mkdir my-app
<br /><span className={styles.prompt}>$</span> cd my-app
<br /><span className={styles.prompt}>$</span> bunx --package react-bun-ssr rbssr init
<br /><span className={styles.prompt}>$</span> bun install
<br /><span className={styles.prompt}>$</span> bun run dev
<br /><span className={styles.success}>✓ Ready on http://localhost:3000</span></code></pre>
        </div>
      </section>

      <section className={styles.closing} aria-labelledby="closing-title">
        <div><p className={styles.eyebrow}>Made for real apps</p><h2 id="closing-title">Useful from the first route. Ready to grow with you.</h2></div>
        <div className={styles.closingLinks}>
          <Link to="/examples">Browse examples <span aria-hidden="true">↗</span></Link>
          <Link to="/benchmarks">See the benchmarks <span aria-hidden="true">↗</span></Link>
          <a href="https://github.com/react-formation/react-bun-ssr">Visit GitHub <span aria-hidden="true">↗</span></a>
        </div>
      </section>
    </main>
  );
}

export function head() {
  return <><title>{SITE_NAME} | React on Bun</title><meta name="description" content="A clearer way to build server-rendered React apps on Bun. File-based routes, streaming, loaders, actions, and thoughtful defaults." /></>;
}

export function meta() {
  return { 'og:title': `${SITE_NAME} | React on Bun`, 'og:type': 'website' };
}
