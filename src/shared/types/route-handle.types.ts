/**
 * `handle` attached to a route object. `chrome: "bare"` marks a full-screen page
 * (reader, game board) that renders without the site navbar and back-to-top button;
 * `"bare-in-app"` does the same only when the Android app opened the page (`?from=app`).
 */
export interface AppRouteHandle {
  chrome?: "bare" | "bare-in-app";
}

export const isAppRouteHandle = (value: unknown): value is AppRouteHandle =>
  typeof value === "object" && value !== null && "chrome" in value;
