import { inject, readonly, shallowRef } from "vue";

const key = Symbol("authika");
const landing = "/callback";

/**
 * Install before the router so that the first navigation already waits for the
 * session. Routes with meta.requiresSession start a login when there is none.
 */
export function createAuthika({ store, router }) {
  let opened = false;
  return {
    install(app) {
      const state = shallowRef(store.state);
      const leave = store.subscribe(() => { state.value = store.state; });
      const remove = router?.beforeEach(guard);
      app.onUnmount(() => {
        leave();
        remove?.();
      });
      app.provide(key, Object.freeze({
        state: readonly(state),
        login: store.login,
        logout: store.logout,
        check: store.check,
        tokenFor: store.tokenFor,
      }));
      if (!router) store.start();
    },
  };

  async function guard(to) {
    const returnPath = await store.start();
    if (to.path === landing) {
      if (!opened && returnPath !== undefined && store.state.status === "authenticated") {
        opened = true;
        return { ...router.resolve(returnPath), replace: true };
      }
      // The router would otherwise write the code back into the address.
      if (Object.keys(to.query).length > 0) return { path: landing, query: {}, replace: true };
    }
    return to.matched.some(route => route.meta.requiresSession) ? store.guard(to.fullPath) : true;
  }
}

/** Reactive, read-only session state and its actions. */
export function useSession() {
  const session = inject(key, undefined);
  if (!session) throw new Error("Install createAuthika() before calling useSession()");
  return session;
}
