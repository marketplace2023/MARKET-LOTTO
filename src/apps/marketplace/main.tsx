import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureApi } from "@/api";
import { MarketApp } from "@/market/MarketApp";

configureApi("public");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MarketApp />
  </StrictMode>,
);
