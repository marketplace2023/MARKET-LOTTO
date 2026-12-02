import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { configureApi } from "@/api";
import { ConsoleApp } from "@/console/ConsoleApp";

configureApi("operator");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConsoleApp space="operator" />
  </StrictMode>,
);
