/** Whether the page was opened inside the Android app (Custom Tab with `?from=app`). */
export const isOpenedFromApp = (search: string) =>
  new URLSearchParams(search).get("from") === "app";

/** Adds `?from=app` to a path without a query when the current page was opened from the app. */
export const withAppOrigin = (path: string, fromApp: boolean) =>
  fromApp ? `${path}?from=app` : path;
