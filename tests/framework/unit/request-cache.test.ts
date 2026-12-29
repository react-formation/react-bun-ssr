import { describe, expect, it } from "bun:test";
import { cache, runWithRequestCache } from "../../../framework/runtime/request-cache";

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

describe("request cache", () => {
  it("runs a cached function once for repeated calls with equal primitive arguments in a request", () => {
    let calls = 0;
    const getUser = cache("users#getUser", (id: string) => {
      calls += 1;
      return { id, call: calls };
    });

    const [first, second] = runWithRequestCache(() => [getUser("u1"), getUser("u1")]);

    expect(calls).toBe(1);
    expect(first).toBe(second);

    // A later request gets a fresh store and re-executes the function.
    const nextRequest = runWithRequestCache(() => getUser("u1"));
    expect(calls).toBe(2);
    expect(nextRequest).not.toBe(first);
  });

  it("shares entries between separately created wrappers that use the same key", () => {
    let calls = 0;
    const defineHelper = () =>
      cache("users#getUser", (id: string) => {
        calls += 1;
        return `viewer:${id}`;
      });
    // Two server bundles importing the same helper module each evaluate it.
    const fromMiddlewareBundle = defineHelper();
    const fromRouteBundle = defineHelper();

    const [a, b] = runWithRequestCache(() => [
      fromMiddlewareBundle("alice"),
      fromRouteBundle("alice"),
    ]);

    expect(calls).toBe(1);
    expect(a).toBe("viewer:alice");
    expect(b).toBe("viewer:alice");
  });

  it("shares one in-flight promise for concurrent async calls", async () => {
    let calls = 0;
    const loadUser = cache("users#loadUser", async (id: string) => {
      calls += 1;
      await delay(5);
      return { id, call: calls };
    });

    const [a, b] = await runWithRequestCache(() => Promise.all([loadUser("u1"), loadUser("u1")]));

    expect(calls).toBe(1);
    expect(a).toBe(b);
  });

  it("keeps different arguments separate", () => {
    let calls = 0;
    const compute = cache("users#compute", (name: string, version: number) => {
      calls += 1;
      return `${name}:${version}`;
    });

    runWithRequestCache(() => {
      expect(compute("a", 1)).toBe("a:1");
      expect(compute("a", 2)).toBe("a:2");
      expect(compute("b", 1)).toBe("b:1");
      expect(compute("a", 1)).toBe("a:1");
    });

    expect(calls).toBe(3);
  });

  it("keys objects and functions by identity", () => {
    let calls = 0;
    const read = cache("filters#read", (filter: { id: string }) => {
      calls += 1;
      return filter.id;
    });
    const firstFilter = { id: "same" };
    const secondFilter = { id: "same" };

    runWithRequestCache(() => {
      expect(read(firstFilter)).toBe("same");
      expect(read(firstFilter)).toBe("same");
      expect(read(secondFilter)).toBe("same");
    });
    expect(calls).toBe(2);

    let fnCalls = 0;
    const runWithCallback = cache("callbacks#run", (callback: () => number) => {
      fnCalls += 1;
      return callback();
    });
    const callback = () => fnCalls;

    runWithRequestCache(() => {
      runWithCallback(callback);
      runWithCallback(callback);
      runWithCallback(() => 1);
    });
    expect(fnCalls).toBe(2);
  });

  it("caches thrown errors and rejections for the rest of the request", async () => {
    let throws = 0;
    const boom = cache("errors#sync", () => {
      throws += 1;
      throw new Error("boom");
    });

    runWithRequestCache(() => {
      expect(() => boom()).toThrow("boom");
      expect(() => boom()).toThrow("boom");
    });
    expect(throws).toBe(1);

    let rejects = 0;
    const fail = cache("errors#async", async () => {
      rejects += 1;
      throw new Error("nope");
    });

    const messages = await runWithRequestCache(async () => {
      const first = await fail().catch((error: unknown) => (error as Error).message);
      const second = await fail().catch((error: unknown) => (error as Error).message);
      return [first, second];
    });

    expect(messages).toEqual(["nope", "nope"]);
    expect(rejects).toBe(1);
  });

  it("isolates concurrent requests", async () => {
    let calls = 0;
    const load = cache("items#load", async (id: string) => {
      calls += 1;
      const call = calls;
      await delay(5);
      return `${id}#${call}`;
    });

    const [requestA, requestB] = await Promise.all([
      runWithRequestCache(() => Promise.all([load("x"), load("x")])),
      runWithRequestCache(() => Promise.all([load("x"), load("x")])),
    ]);

    expect(calls).toBe(2);
    expect(requestA[0]).toBe(requestA[1]);
    expect(requestB[0]).toBe(requestB[1]);
    expect(requestA[0]).not.toBe(requestB[0]);
  });

  it("passes through outside a request scope", () => {
    let calls = 0;
    const load = cache("items#load-outside", (id: string) => {
      calls += 1;
      return id;
    });

    expect(load("x")).toBe("x");
    expect(load("x")).toBe("x");
    expect(calls).toBe(2);
  });

  it("keeps different keys independent", () => {
    let calls = 0;
    const read = (id: string) => {
      calls += 1;
      return id;
    };
    const first = cache("module#first", read);
    const second = cache("module#second", read);

    runWithRequestCache(() => {
      first("x");
      second("x");
      first("x");
    });

    expect(calls).toBe(2);
  });

  it("rejects an empty or missing key", () => {
    expect(() => cache("", (value: string) => value)).toThrow("non-empty string key");
    expect(() => cache(undefined as unknown as string, (value: string) => value)).toThrow(
      "non-empty string key",
    );
  });

  it("returns the callback result and starts a fresh store for nested runs", () => {
    let calls = 0;
    const read = cache("counter#read", () => {
      calls += 1;
      return calls;
    });

    const outer = runWithRequestCache(() => {
      expect(read()).toBe(1);
      const inner = runWithRequestCache(() => read());
      expect(inner).toBe(2);
      return read();
    });

    expect(outer).toBe(1);
    expect(calls).toBe(2);
  });

  it("preserves the receiver when invoking a cached method", () => {
    const service = {
      prefix: "svc",
      read: cache("service#read", function (this: { prefix: string }, id: string) {
        return `${this.prefix}:${id}`;
      }),
    };

    expect(runWithRequestCache(() => service.read("x"))).toBe("svc:x");
  });
});
