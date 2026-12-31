import type { Connection } from "home-assistant-js-websocket";
import { describe, expect, it, vi } from "vitest";
import type {
  ThreadRouter,
  ThreadRouterDiscoveryEvent,
} from "../../src/data/thread";
import { subscribeDiscoverThreadRouters } from "../../src/data/thread";

// After a reconnect Core discovers the routers again, one message each, and
// never tells which ones were removed while the connection was down.

const discovered = (key: string): ThreadRouterDiscoveryEvent => ({
  key,
  type: "router_discovered",
  data: { extended_address: key } as ThreadRouter,
});

const subscribe = async () => {
  let send: (message: ThreadRouterDiscoveryEvent) => void = () => undefined;
  const readyListeners = new Set<() => void>();
  const connection = {
    subscribeMessage: vi.fn((callback) => {
      send = callback;
      return Promise.resolve(() => Promise.resolve());
    }),
    addEventListener: (_type: string, listener: () => void) =>
      readyListeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) =>
      readyListeners.delete(listener),
  } as unknown as Connection;
  const onChange = vi.fn<(routers: ThreadRouter[]) => void>();
  const unsub = await subscribeDiscoverThreadRouters(connection, onChange);
  return {
    send: (message: ThreadRouterDiscoveryEvent) => send(message),
    reconnect: () => readyListeners.forEach((listener) => listener()),
    readyListeners,
    unsub,
    routers: () =>
      onChange.mock.lastCall![0].map((router) => router.extended_address),
  };
};

describe("subscribeDiscoverThreadRouters", () => {
  it("adds and removes routers", async () => {
    const { send, routers } = await subscribe();
    send(discovered("a"));
    send(discovered("b"));
    expect(routers()).toEqual(["a", "b"]);

    send({ key: "a", type: "router_removed" });
    expect(routers()).toEqual(["b"]);
  });

  it("drops routers that are not discovered again after a reconnect", async () => {
    const { send, reconnect, routers } = await subscribe();
    send(discovered("a"));
    send(discovered("b"));

    reconnect();
    expect(routers()).toEqual([]);

    send(discovered("b"));
    expect(routers()).toEqual(["b"]);
  });

  it("stops listening for reconnects when unsubscribed", async () => {
    const { readyListeners, unsub } = await subscribe();
    expect(readyListeners.size).toBe(1);
    await unsub();
    expect(readyListeners.size).toBe(0);
  });
});
