import { Link } from 'react-bun-ssr/route';
import blogManifestData from '../blog/blog-manifest.json';
import manifestData from './docs-manifest.json';
import { sidebar } from './_sidebar';
import { serializeJsonLd } from '../../lib/site';
import { createSoftwareSourceCodeJsonLd, createWebSiteJsonLd } from '../../lib/structured-data';
import styles from './index.module.css';

interface DocManifestEntry {
  slug: string;
  title: string;
  navTitle: string;
  description: string;
  section: string;
  kind: 'overview' | 'guide' | 'reference' | 'api' | 'migration';
}

interface BlogManifestEntry {
  slug: string;
  title: string;
  description: string;
  author: string;
  publishedLabel: string;
}

const featuredValues = [
  {
    title: 'Bun-native runtime',
    description: 'No Node adapter layer. The runtime, build, markdown, and server paths stay Bun-first.',
  },
  {
    title: 'File-based routing',
    description: 'Pages, APIs, layouts, groups, and markdown routes live in one coherent route tree.',
  },
  {
    title: 'Loaders, actions, and defer',
    description: 'Data loading, mutation, and progressive streaming are built into the route contract.',
  },
  {
    title: 'Streaming SSR',
    description: 'Full document streaming and deferred payloads work for first load and soft transitions.',
  },
  {
    title: 'Client transitions',
    description: 'Link and useRouter preserve shared layouts while moving across server-rendered pages.',
  },
  {
    title: 'Markdown routes',
    description: 'Author docs as first-class .md route files without hand-written TSX wrappers.',
  },
];

export default function DocsHomePage() {
  const manifest = manifestData as DocManifestEntry[];
  const blogManifest = blogManifestData as BlogManifestEntry[];
  const guideCount = manifest.filter(entry => entry.kind === 'guide').length;
  const latestPost = blogManifest[0] ?? null;

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>Documentation</p>
          <h1>Everything you need to build with react-bun-ssr.</h1>
          <p className={styles.lead}>
            Follow a guided path from your first route to production, or jump straight to the part of the framework you need.
          </p>
          <div className={styles.actions}>
            <Link className={styles.primaryCta} to="/docs/start/quick-start">
              Start with Quick Start
            </Link>
            <Link className={styles.secondaryCta} to="/docs/routing/file-based-routing">
              Explore Routing
            </Link>
          </div>
        </div>

        <div className={styles.heroPanel}>
          <p>Start a new project</p>
          <pre>
            <code>{`bun --version\nmkdir task-tracker\ncd task-tracker\nbunx --package react-bun-ssr rbssr init\nbun install\nbun run dev`}</code>
          </pre>
          <div className={styles.heroStats}>
            <div>
              <strong>{manifest.length}</strong>
              <span>reference pages</span>
            </div>
            <div>
              <strong>{guideCount}</strong>
              <span>guided walkthroughs</span>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.pathGrid}>
        <div className={styles.sectionIntro}>
          <p className={styles.eyebrow}>Find your way</p>
          <h2>Start with the guide that fits your next step.</h2>
        </div>
        <div className={styles.cards}>
          {sidebar
            .filter(section => ['start', 'routing', 'data', 'rendering', 'deployment'].includes(section.id))
            .map(section => (
              <section key={section.id} className={styles.card}>
                <p className={styles.cardEyebrow}>{section.title}</p>
                <ul>
                  {section.items.slice(0, 3).map(item => (
                    <li key={item.slug}>
                      <Link to={`/docs/${item.slug}`}>{item.title}</Link>
                      <span>{item.description}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
        </div>
      </section>

      <section className={styles.valueSection}>
        <div className={styles.sectionIntro}>
          <p className={styles.eyebrow}>Why teams pick it</p>
          <h2>A complete foundation, kept simple.</h2>
        </div>
        <div className={styles.valueGrid}>
          {featuredValues.map(item => (
            <article key={item.title} className={styles.valueCard}>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.callout}>
        <div>
          <p className={styles.eyebrow}>Generated reference</p>
          <h2>Find the details when you need them.</h2>
          <p>
            Start with the curated API overview, then move into the generated package pages when you
            need exact signatures.
          </p>
        </div>
        <div className={styles.calloutLinks}>
          <Link to="/docs/api/overview">API Overview</Link>
          <Link to="/docs/api/react-bun-ssr">react-bun-ssr</Link>
          <Link to="/docs/api/react-bun-ssr-route">react-bun-ssr/route</Link>
          <Link to="/benchmarks">Benchmarks</Link>
          <Link to="/comparison/react-bun-ssr-vs-nextjs">Next.js Comparison</Link>
          <Link to="/examples">Examples</Link>
          <Link to="/roadmap">Roadmap</Link>
        </div>
      </section>

      {latestPost ? (
        <section className={styles.blogCallout}>
          <div>
            <p className={styles.eyebrow}>From the blog</p>
            <h2>{latestPost.title}</h2>
            <p>
              {latestPost.description} Written by {latestPost.author} on {latestPost.publishedLabel}.
            </p>
          </div>
          <div className={styles.calloutLinks}>
            <Link to={`/blog/${latestPost.slug}`}>Read the article</Link>
            <Link to="/blog">Open the blog</Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function head() {
  return (
    <>
      <title>react-bun-ssr | Documentation</title>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(createWebSiteJsonLd()) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(createSoftwareSourceCodeJsonLd()) }}
      />
    </>
  );
}

export function meta() {
  return {
    description: 'Bun-native SSR React framework docs covering routing, data, rendering, styling, tooling, and deployment.',
    'og:title': 'react-bun-ssr | Documentation',
    'og:type': 'website',
  };
}
