import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ command }) => {
  const csp = command === "build"
    ? "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self';"
    : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' http://localhost:* ws://localhost:*; object-src 'none'; base-uri 'self';";

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "tymr-content-security-policy",
        transformIndexHtml(html) {
          return html.replace(
            "</head>",
            `    <meta http-equiv="Content-Security-Policy" content="${csp}">\n  </head>`,
          );
        },
      },
    ],
  };
});