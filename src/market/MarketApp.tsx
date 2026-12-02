import { useEffect, useState } from "react";
import { api } from "@/api";
import { RegisterPage } from "@/components/platform/RegisterPage";
import { PublicPortal } from "@/components/platform/PublicPortal";
import {
  consolePaths,
  marketHash,
  parseMarketRoute,
  type MarketRoute,
} from "@/routes";
import { spaceLink } from "@/spaces";
import "@/platform.css";
import "@/marketplace.css";
import "@/account-scope.css";
import "@/gaming.css";
import "@/portal.css";
import "@/house.css";

/** The public marketplace app: no private session lives here. */
export function MarketApp() {
  const [route, setRoute] = useState<MarketRoute>(() =>
    parseMarketRoute(location.hash),
  );
  useEffect(() => {
    const sync = () => setRoute(parseMarketRoute(location.hash));
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);
  // Older links (#/agencias/…, #public-agency/…) are rewritten to their new address.
  const canonical = marketHash(route);
  useEffect(() => {
    if (canonical && location.hash !== canonical)
      window.history.replaceState(null, "", canonical);
  }, [canonical, route]);

  if (route.kind === "register")
    return (
      <RegisterPage
        currentUser={null}
        onRegistered={async () => {
          // The new account opens its own console, in its own app.
          window.location.assign(spaceLink("operator", consolePaths.app()));
        }}
        onSwitchAccount={async () => {
          await api("/auth/logout", "POST", {}, "operator");
        }}
      />
    );
  return <PublicPortal view={route} />;
}
