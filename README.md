# Authika for Vue

Reactive session state and route guards for Vue 3.5 with Vue Router 5
([#147](https://github.com/authika-io/authika/issues/147)).

Install the package locally with `npm install /path/to/authika-vue`. It depends
on a reviewed commit of [@authika/js](https://github.com/authika-io/authika-js),
whose guide explains the client adapters and the session store.

```js
// session.js
import { demoClient } from "@authika/js";
import { sessionStore } from "@authika/js/store";

export const store = sessionStore(demoClient({ realm: "east", exchange, verifyIdToken, userinfo, revoke }));
```

```js
import { createAuthika } from "@authika/vue";

const router = createRouter({ history: createWebHistory(), routes: [
  { path: "/", component: Home },
  { path: "/reports", component: Reports, meta: { requiresSession: true } },
  { path: "/callback", component: SignInFailed },
] });
createApp(App).use(createAuthika({ store, router })).use(router).mount("#app");
```

Install the plugin before the router, so that the first navigation waits for
the session. The callback route is shown only when a sign-in fails. After a
success the router opens the page that started the login.

```vue
<script setup>
import { useSession } from "@authika/vue";
const { state, login, logout } = useSession();
</script>

<template>
  <button v-if="state.status === 'authenticated'" @click="logout()">Sign out {{ state.subject }}</button>
  <button v-else @click="login('/')">Sign in</button>
</template>
```

`state.status` is `loading`, `anonymous`, `authenticated` or `error`.
`logout()` updates every view at once and rejects if the issuer did not
confirm revocation. `tokenFor(url)` returns the bearer only for URLs of the
issuer that granted it. `check()` asks the issuer about the session.

## Security and limits

- Tokens stay in memory. A reload starts anonymous, and `login()` signs the
  visitor in again.
- The code leaves the address bar before the exchange. Startup is shared, so
  it is redeemed once however often the application initializes.
- Guards protect the interface only. Every API must check access itself.
- Only the two synthetic loopback realms are supported. Human security review
  is required before extending this.

Run `npm ci --ignore-scripts`, `npm test` and `npm run types`. The tests run the real framework
and store in jsdom with simulated adapters. A real browser has not been tested.
