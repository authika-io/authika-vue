import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { arrive, issuer, secret, setup, until, visit } from "./fixture.mjs";
const { createApp, h, isReadonly, nextTick } = await import("vue");
const { createRouter, createWebHistory, RouterView } = await import("vue-router");
const { createAuthika, useSession } = await import("./index.mjs");

let app;
afterEach(() => { app?.unmount(); app = undefined; });

function mount(store) {
  let session;
  const page = name => ({ setup() { session = useSession(); return () => h("p", name + " " + session.state.value.status); } });
  const router = createRouter({ history: createWebHistory(), routes: [
    { path: "/", component: page("home") },
    { path: "/reports", component: page("reports"), meta: { requiresSession: true } },
    { path: "/callback", component: page("callback") },
  ] });
  app = createApp({ render: () => h(RouterView) });
  app.use(createAuthika({ store, router }));
  app.use(router);
  app.mount("#app");
  return { router, text: () => document.querySelector("#app").textContent, session: () => session };
}

test("the callback signs in once and returns to the protected route", async () => {
  const demo = setup();
  await arrive(demo, "/reports?tab=1#top");
  const { router, text, session } = mount(demo.store);
  await until(() => text() === "reports authenticated");
  assert.equal(router.currentRoute.value.fullPath, "/reports?tab=1#top");
  assert.equal(session().state.value.subject, "alice");
  assert.ok(isReadonly(session().state));
  assert.deepEqual(demo.calls, ["authorization_code"]);
  assert.ok(!document.documentElement.outerHTML.includes(secret));
});

test("an application that started the store early still returns to its route", async () => {
  const demo = setup();
  await arrive(demo, "/reports");
  await demo.store.start();
  const { text } = mount(demo.store);
  await until(() => text() === "reports authenticated");
  assert.deepEqual(demo.calls, ["authorization_code"]);
});

test("a protected route waits for login and stays unrendered", async () => {
  const demo = setup();
  visit("/reports?tab=2");
  const { text } = mount(demo.store);
  await until(() => demo.redirects.length === 1);
  assert.equal(text(), "");
  assert.equal(new URL(demo.redirects[0]).origin + "/east", issuer);
  assert.match([...demo.values.values()][0], /"returnPath":"\/reports\?tab=2"/);
});

test("a rejected callback shows the error page without the code or a redirect loop", async () => {
  const demo = setup();
  await arrive(demo, "/reports", { state: "wrong" });
  const { router, text } = mount(demo.store);
  await until(() => text() === "callback error");
  assert.equal(location.href, "http://127.0.0.1:9000/callback");
  assert.equal(router.currentRoute.value.fullPath, "/callback");
  assert.deepEqual([demo.calls, demo.redirects], [[], []]);
  await router.push("/reports");
  assert.equal(router.currentRoute.value.path, "/callback");
  assert.equal(demo.redirects.length, 0);
});

test("a reload starts anonymous and replays nothing", async () => {
  const demo = setup();
  await arrive(demo, "/");
  const first = mount(demo.store);
  await until(() => first.text() === "home authenticated");
  app.unmount();
  const reloaded = setup({ storage: demo.values });
  const { text } = mount(reloaded.store);
  await until(() => text() === "home anonymous");
  assert.deepEqual(reloaded.calls, []);
});

test("logout updates every view at once and closes protected routes", async () => {
  let confirm;
  const demo = setup({ adapters: { revoke: () => new Promise(resolve => { confirm = resolve; }) } });
  await arrive(demo, "/");
  const { router, text, session } = mount(demo.store);
  await until(() => text() === "home authenticated");
  const pending = session().logout();
  await nextTick();
  assert.equal(text(), "home anonymous");
  assert.equal(session().tokenFor(issuer + "/userinfo"), undefined);
  await until(() => confirm);
  confirm(true);
  await pending;
  await router.push("/reports");
  assert.equal(router.currentRoute.value.path, "/");
  assert.equal(demo.redirects.length, 1);
});

test("an outage during logout still ends access and hides the cause", async () => {
  const demo = setup({ adapters: { revoke: () => { throw new Error(secret); } } });
  await arrive(demo, "/");
  const { text, session } = mount(demo.store);
  await until(() => text() === "home authenticated");
  await assert.rejects(session().logout(), { message: "Sign-out could not be confirmed" });
  await until(() => text() === "home anonymous");
});

test("bearers stay with their issuer and unmounted apps stop listening", async () => {
  const demo = setup();
  await arrive(demo, "/");
  const { text, session } = mount(demo.store);
  await until(() => text() === "home authenticated");
  assert.equal(session().tokenFor(issuer + "/userinfo"), secret);
  assert.equal(session().tokenFor("http://127.0.0.1:8081/west/userinfo"), undefined);
  const { state } = session();
  app.unmount();
  app = undefined;
  await demo.store.logout();
  assert.equal(state.value.status, "authenticated");
});

test("useSession requires the plugin", () => {
  app = createApp({ setup() { useSession(); return () => null; } });
  app.config.warnHandler = () => {};
  assert.throws(() => app.mount("#app"), /createAuthika/);
  app = undefined;
});
