// Test only. Runs the real client and store against simulated adapters.
import { JSDOM } from "jsdom";
import { demoClient } from "@authika/js";
import { sessionStore } from "@authika/js/store";

export const origin = "http://127.0.0.1:9000";
export const issuer = "http://127.0.0.1:8081/east";
export const secret = "private-access-token";

const dom = new JSDOM('<!doctype html><div id="app"></div>', { url: origin + "/", pretendToBeVisual: true });
for (const name of ["window", "document", "location", "history", "Node", "Element", "HTMLElement", "SVGElement",
  "Event", "MouseEvent", "MutationObserver"]) {
  Object.defineProperty(globalThis, name, { value: name === "window" ? dom.window : dom.window[name], configurable: true });
}

export function setup({ adapters = {}, storage: values = new Map() } = {}) {
  const calls = [];
  const redirects = [];
  const client = demoClient({
    realm: "east",
    storage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    },
    exchange(url, form) {
      calls.push(form.get("grant_type"));
      return { token_type: "Bearer", access_token: secret, refresh_token: "r" + calls.length, id_token: "t" };
    },
    verifyIdToken: (_, { issuer: iss, audience: aud, nonce }) => ({ iss, aud, nonce, sub: "alice", exp: 9e9 }),
    userinfo: () => ({ sub: "alice" }),
    revoke: () => { calls.push("revoke"); return true; },
    ...adapters,
  });
  const store = sessionStore(client, { navigation: {
    href: () => location.href,
    replace: path => history.replaceState(history.state, "", path),
    assign: url => redirects.push(url),
  } });
  return { store, client, calls, redirects, values };
}

export const visit = path => history.replaceState(null, "", path);

/** Leave a pending transaction and open its callback URL, as the issuer would. */
export async function arrive({ client }, returnPath, changes = {}) {
  const state = new URL(await client.authorize(returnPath)).searchParams.get("state");
  visit("/callback?" + new URLSearchParams({ code: "private-code", state, iss: issuer, ...changes }));
}

export async function until(condition) {
  for (let i = 0; i < 200; i++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  throw new Error("Condition not reached: " + document.body.innerHTML);
}
