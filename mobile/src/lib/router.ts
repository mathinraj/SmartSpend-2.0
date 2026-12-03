import { router as expoRouter, useRouter } from 'expo-router';
import { useLayoutEffect } from 'react';

type Router = typeof expoRouter;

let bound: Router | null = null;

/**
 * Use this instead of expo-router's `router`. That one is filled in when the app's screens mount and
 * emptied when they unmount, so when Android recreates the app (font size change, low memory) and the
 * old screens unmount after the new ones mount, every `router.push` throws "The imperative router is
 * unavailable before the first render has finished" until the app restarts. This forwards to the router
 * of the screens that mounted last, falling back to expo-router's before they have.
 */
export const router: Router = new Proxy(expoRouter, {
  get: (target, key) => Reflect.get(bound ?? target, key),
});

/** Points `router` at this screen tree. Call once, in the root layout. */
export function useBindRouter() {
  const current = useRouter();
  useLayoutEffect(() => {
    bound = current;
    return () => {
      if (bound === current) bound = null;
    };
  }, [current]);
}
