import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import "./index.css"

try {
  const link = (document.querySelector("link[rel*='icon']") as HTMLLinkElement) || document.createElement("link")
  link.type = "image/png"
  link.rel = "shortcut icon"
  link.href = `/logo-pantau.png?v=${Date.now()}`
  document.getElementsByTagName("head")[0].appendChild(link)
} catch {
  // ignore
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

