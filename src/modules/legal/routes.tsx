import type { RouteObject } from "react-router-dom";

import { ColorModeScope } from "@/shared/components/ColorModeScope/ColorModeScope";
import type { AppRouteHandle } from "@/shared/types/route-handle.types";

import { PrivacyPage } from "./pages/PrivacyPage";
import { TermsPage } from "./pages/TermsPage";

/** The Android app opens these pages in a Custom Tab with `?from=app` (no site chrome there). */
const handle: AppRouteHandle = { chrome: "bare-in-app" };

/* Public pages: readable without an account. */
export const legalRoutes: RouteObject[] = [
  {
    path: "/terms",
    handle,
    element: (
      <ColorModeScope>
        <TermsPage />
      </ColorModeScope>
    ),
  },
  {
    path: "/privacy",
    handle,
    element: (
      <ColorModeScope>
        <PrivacyPage />
      </ColorModeScope>
    ),
  },
];
