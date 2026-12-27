// Compile only.
import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import type { SessionStore } from "@authika/js/store";
import { createAuthika, useSession } from "@authika/vue";

declare const store: SessionStore;
const router = createRouter({ history: createWebHistory(), routes: [
  { path: "/", redirect: "/reports", meta: { requiresSession: true } },
] });
createApp({}).use(createAuthika({ store, router }));
const session = useSession();
const subject: string | undefined = session.state.value.subject;
void subject;
// @ts-expect-error The state is read-only.
session.state.value = session.state.value;
// @ts-expect-error A store is required.
createAuthika({ router });
