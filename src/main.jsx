import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";
import { Toaster } from "sonner";
import { installerFiltreVille } from "@/lib/villeFetch";
import { installerSuiviErreurs } from "@/lib/usage";

installerFiltreVille();
installerSuiviErreurs();

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
    <Toaster position="top-center" richColors closeButton />
  </React.StrictMode>,
);
