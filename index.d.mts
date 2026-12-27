import type { Plugin, ShallowRef } from "vue";
import type { Router } from "vue-router";
import type { SessionState, SessionStore } from "@authika/js/store";

export interface SessionActions extends Pick<SessionStore, "login" | "logout" | "check" | "tokenFor"> {
  readonly state: Readonly<ShallowRef<SessionState>>;
}

export function createAuthika(options: { store: SessionStore; router?: Router }): Plugin;
export function useSession(): SessionActions;

declare module "vue-router" {
  interface RouteMeta {
    /** Start a login when the visitor has no session. */
    requiresSession?: boolean;
  }
}
