/** Whether an access token expires within 30 seconds (unreadable tokens are left to the server). */
export function expiresSoon(token: string) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).exp * 1000 < Date.now() + 30000;
  } catch {
    return false;
  }
}
