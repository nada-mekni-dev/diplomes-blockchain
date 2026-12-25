import React from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App.jsx";
import "./styles.css";
import { setLang, getLang } from "./lib/i18n.js";
setLang(getLang());
createRoot(document.getElementById("root")).render(<HashRouter><App /></HashRouter>);
