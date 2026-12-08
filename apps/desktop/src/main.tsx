import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
// Design tokens must come before component styles
import "@lumi/tokens/styles.css";
import "./globals.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
