import { Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  collectHeadElements,
  createManagedHeadMarkup,
} from "./render";
import type {
  HydrationDocumentAssets,
  Params,
  RenderPayload,
  RouteModuleBundle,
} from "./types";

export interface RouteDocumentProjection {
  renderPayload: RenderPayload;
  clientPayload: RenderPayload;
  headElements: ReactNode[];
  managedHeadMarkup: string;
  assets: HydrationDocumentAssets;
}

export function projectRouteDocument(options: {
  modules: RouteModuleBundle;
  routeId: string;
  params: Params;
  url: string;
  loaderDataForRender: unknown;
  loaderDataForClient: unknown;
  error?: RenderPayload["error"];
  assets: HydrationDocumentAssets;
}): RouteDocumentProjection {
  const renderPayload: RenderPayload = {
    routeId: options.routeId,
    loaderData: options.loaderDataForRender,
    params: options.params,
    url: options.url,
    ...(options.error === undefined ? {} : { error: options.error }),
  };
  let documentLang = "en";
  const context = {
    data: renderPayload.loaderData,
    params: renderPayload.params,
    url: new URL(renderPayload.url),
    error: renderPayload.error,
  };
  for (const module of [options.modules.root, ...options.modules.layouts, options.modules.route]) {
    const language = module.documentLang?.(context);
    if (typeof language === "string" && language.trim().length > 0) {
      documentLang = language.trim();
    }
  }
  renderPayload.documentLang = documentLang;
  const clientPayload: RenderPayload = {
    ...renderPayload,
    loaderData: options.loaderDataForClient,
  };
  const headElements = collectHeadElements(options.modules, renderPayload);
  const headMarkup = renderToStaticMarkup(<Fragment>{headElements}</Fragment>);

  return {
    renderPayload,
    clientPayload,
    headElements,
    managedHeadMarkup: createManagedHeadMarkup({
      headMarkup,
      assets: options.assets,
    }),
    assets: options.assets,
  };
}
