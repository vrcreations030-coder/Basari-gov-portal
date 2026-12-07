import React from "react";
import { renderToString } from "react-dom/server";
import App from "./App";

export function render(pathname: string): string {
  const url = new URL(pathname, "https://basari.invalid");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: {
        pathname: url.pathname,
        search: url.search,
        origin: url.origin,
        href: url.href
      }
    }
  });
  return renderToString(React.createElement(App));
}
