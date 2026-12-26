import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const origin =
  process.env.PUBLIC_ORIGIN ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
    : "");
const preview = {
  name: "preview-url",
  transformIndexHtml(html) {
    const image = origin
      ? new URL("/preview.jpg", origin).href
      : "/preview.jpg";
    return html.replace('content="/preview.jpg"', 'content="' + image + '"');
  },
};
export default defineConfig({ plugins: [react(), tailwind(), preview] });
