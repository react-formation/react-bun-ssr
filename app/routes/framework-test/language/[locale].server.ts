import type { DocumentLangFn, Loader } from "react-bun-ssr/route";

export const loader: Loader = ({ params }) => ({
  language: params.locale === "fr" || params.locale === "en" ? params.locale : undefined,
  message: params.locale === "fr" ? "Bonjour" : "Hello",
});

export const documentLang: DocumentLangFn = ({ data }) =>
  (data as { language?: string }).language;
