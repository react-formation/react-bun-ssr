---
title: HTML Head Metadata for React SSR Routes
navTitle: Head and Meta
description: Set route titles, meta descriptions, Open Graph tags, and head output in react-bun-ssr so SEO, hydration, and transitions stay aligned.
section: Rendering
order: 3
kind: guide
tags: seo,head,meta,title
---

# Head and Meta

Each route can contribute document metadata. The framework renders it on the server and reconciles the managed head region during soft transitions.

## Minimal working example

```tsx
export function head() {
  return <title>Task Tracker | Open Tasks</title>;
}

export function meta() {
  return {
    description: "Track open work with Bun-native SSR and soft transitions.",
    "og:title": "Task Tracker | Open Tasks",
    "og:type": "website",
    keywords: "tasks,react,bun,ssr",
  };
}
```

## Why this matters

Accessible client transitions rely on unique route titles. Search engines and social previews do too.

## Document language

Export a synchronous `documentLang` callback from `app/root.tsx`, a layout, a page, or its `*.server.ts(x)` companion to set the framework-owned outer `<html lang>` attribute. The callback receives the same request-scoped context as `head`: `url`, `params`, `data` (the matched page's loader data), and `error`.

For example, an application that serves French under `/fr` and English under `/en` can select its language in the root server companion:

```ts
// app/root.server.ts
import type { DocumentLangFn } from "react-bun-ssr/route";

export const documentLang: DocumentLangFn = ({ url }) => {
  const locale = url.pathname.split("/")[1];
  return locale === "fr" ? "fr" : "en";
};
```

Requests to `/fr` now contain `<html lang="fr">` in the initial HTML; `/en` produces `<html lang="en">`. RBSSR transports that resolved value to hydration and updates `document.documentElement.lang` when a soft navigation or history navigation commits. The callback runs on the server, not again during hydration. Keep Bun-only imports in the server companion.

Applications can also select language in their loader using request cookies or middleware locals, then return it as loader data:

```ts
// app/routes/account.server.ts
import type { DocumentLangFn, Loader } from "react-bun-ssr/route";

export const loader: Loader = ({ cookies }) => ({
  language: cookies.get("language") === "fr" ? "fr" : "en",
});

export const documentLang: DocumentLangFn = ({ data }) =>
  (data as { language?: string } | null)?.language;
```

- Resolution follows root → outer layouts → inner layouts → page; the deepest nonblank result wins.
- `undefined` or a blank string inherits the preceding value. Surrounding whitespace is trimmed. With no configured value, the language is `en`, including after navigation from a French page.
- Use a valid language tag such as `fr`, `en`, or `fr-CA`. Applications own locale selection and language-tag validity; RBSSR performs no locale detection or translation.
- Select language from data available before rendering, rather than a deferred promise. Loader data can be `null` when rendering errors or missing pages; URL-based root selection also works for unmatched URLs.
- Values stay isolated to each request and are escaped as HTML attributes. Do not render another `<html>` or `<body>` inside your root component, and do not mutate a shared module variable to select a request's language.

### Example with i18next

Install i18next in your application with `bun add i18next`. Create an instance inside the loader, wait for initialization, and return its `resolvedLanguage` with the translated content. This keeps simultaneous French and English requests isolated. See the [i18next API](https://www.i18next.com/overview/api) for instance creation and language resolution.

```ts
// app/routes/[locale].server.ts
import { createInstance } from "i18next";
import type { DocumentLangFn, Loader } from "react-bun-ssr/route";

export const loader: Loader = async ({ params }) => {
  const i18n = createInstance();
  await i18n.init({
    lng: params.locale === "fr" ? "fr" : "en",
    fallbackLng: "en",
    supportedLngs: ["en", "fr"],
    resources: {
      en: { translation: { greeting: "Hello" } },
      fr: { translation: { greeting: "Bonjour" } },
    },
  });

  return {
    language: i18n.resolvedLanguage ?? "en",
    greeting: i18n.t("greeting"),
  };
};

export const documentLang: DocumentLangFn = ({ data }) =>
  (data as { language?: string } | null)?.language;
```

```tsx
// app/routes/[locale].tsx
import { Link, useLoaderData } from "react-bun-ssr/route";

export default function LocalizedPage() {
  const { greeting } = useLoaderData<{ language: string; greeting: string }>();
  return (
    <main>
      <h1>{greeting}</h1>
      <nav aria-label="Language">
        <Link to="/fr" lang="fr">Français</Link>{" "}
        <Link to="/en" lang="en">English</Link>
      </nav>
    </main>
  );
}
```

With a root that renders `<Outlet />`, `/fr` serves `<html lang="fr">` and `Bonjour`, while `/en` serves `<html lang="en">` and `Hello`. The translated strings and resolved language travel together in the loader payload, so hydration reuses the server's values and `Link` navigation updates content and document language together. i18next stays in the server companion; the browser renders the serialized strings. Avoid calling `changeLanguage()` on a shared server singleton for each request. Keep the URL-based root callback above if localized error and unmatched-page documents also need their language when loader data is absent.

## JSON-LD structured data

Return JSON-LD from `head` as a script with a single serialized string child. RBSSR preserves that string while normalizing titles, in both string and streamed SSR. The same collected head output is used for soft transitions.

```tsx
export function head() {
  const structured = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: "Task Tracker Guide",
  };
  const json = JSON.stringify(structured).replace(/</g, "\\u003c");

  return <script type="application/ld+json">{json}</script>;
}
```

Serialize objects with `JSON.stringify` and escape `<` as `\u003c` before embedding values that may contain untrusted text. This prevents a value containing `</script>` from closing the script element. JSON-LD is data, not executable JavaScript. An existing `dangerouslySetInnerHTML={{ __html: json }}` script using the same safely serialized string remains supported; never pass untrusted HTML directly.

## Rules

- `<title>` should resolve to a single string value.
- Keep metadata deterministic between server render and hydration.
- Prefer route-specific titles over generic app-wide titles.

## Related APIs

- [`DocumentLangFn`](/docs/api/react-bun-ssr-route)
- [`RouteModule`](/docs/api/react-bun-ssr-route)
- [`useRouter`](/docs/api/react-bun-ssr-route)

## Next step

Move into [CSS Modules](/docs/styling/css-modules) to style the app without a global CSS dump.
