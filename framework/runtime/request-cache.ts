import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Request-scoped memoization for server helpers (SQL queries, API calls, …).
 *
 * Results live in a per-request store entered by `runWithRequestCache` and are
 * dropped with the request. Entries are keyed by the explicit string key plus
 * the call arguments (primitives by value, objects and functions by identity,
 * like React's `cache`). The key must be stable across server module bundles:
 * react-bun-ssr bundles every route, layout, middleware and companion file
 * separately, so two imports of the same helper module can be different
 * module instances with different function identities.
 */

interface CacheNode {
  state: 0 | 1 | 2;
  value: unknown;
  objectChildren: WeakMap<object, CacheNode> | null;
  primitiveChildren: Map<unknown, CacheNode> | null;
}

type RequestCacheStore = Map<string, CacheNode>;

function createCacheNode(): CacheNode {
  return {
    state: 0,
    value: undefined,
    objectChildren: null,
    primitiveChildren: null,
  };
}

function nextCacheNode(node: CacheNode, args: readonly unknown[]): CacheNode {
  let current = node;

  for (const arg of args) {
    if (typeof arg === "function" || (typeof arg === "object" && arg !== null)) {
      const children = (current.objectChildren ??= new WeakMap<object, CacheNode>());
      let child = children.get(arg);
      if (!child) {
        child = createCacheNode();
        children.set(arg, child);
      }
      current = child;
      continue;
    }

    const children = (current.primitiveChildren ??= new Map<unknown, CacheNode>());
    let child = children.get(arg);
    if (!child) {
      child = createCacheNode();
      children.set(arg, child);
    }
    current = child;
  }

  return current;
}

// Bun resolves `node:async_hooks` to an empty module in browser builds, so the
// constructor must be checked before anything is constructed at module load.
const RequestCacheStorage = typeof AsyncLocalStorage === "function" ? AsyncLocalStorage : null;

const requestCacheStorage: AsyncLocalStorage<RequestCacheStore> | null = RequestCacheStorage
  ? new RequestCacheStorage<RequestCacheStore>()
  : null;

/**
 * Runs `fn` inside a fresh request-scoped cache store. Promises, timers and
 * streams created inside `fn` keep the store until they settle; a nested call
 * starts a separate store.
 */
export function runWithRequestCache<T>(fn: () => T): T {
  if (!requestCacheStorage) {
    return fn();
  }

  return requestCacheStorage.run(new Map(), fn);
}

/**
 * Memoizes `fn` for the duration of the current request under `key`.
 *
 * Inside a request, repeated calls with the same key and arguments execute
 * `fn` once and share the result; async results share the in-flight promise,
 * and thrown errors or rejections are cached for the rest of the request.
 * Outside a request — and in browser bundles — the wrapper calls `fn` directly.
 *
 * `key` must name the logical computation, not the function object, because a
 * helper module imported by two separately bundled server files (for example a
 * middleware and a route loader) is evaluated twice. Use a module-qualified
 * key such as `"app/lib/users.server.ts#getUser"`.
 */
export function cache<Args extends unknown[], Result>(
  key: string,
  fn: (...args: Args) => Result,
): (...args: Args) => Result {
  if (typeof key !== "string" || key.length === 0) {
    throw new TypeError("[rbssr] cache(key, fn) requires a non-empty string key.");
  }

  if (!requestCacheStorage) {
    return fn;
  }

  return function cached(this: unknown, ...args: Args): Result {
    const store = requestCacheStorage.getStore();
    if (!store) {
      return fn.apply(this, args);
    }

    let root = store.get(key);
    if (!root) {
      root = createCacheNode();
      store.set(key, root);
    }

    const node = nextCacheNode(root, args);

    if (node.state === 1) {
      return node.value as Result;
    }

    if (node.state === 2) {
      throw node.value;
    }

    try {
      const result = fn.apply(this, args);
      node.state = 1;
      node.value = result;
      return result;
    } catch (error) {
      node.state = 2;
      node.value = error;
      throw error;
    }
  };
}
