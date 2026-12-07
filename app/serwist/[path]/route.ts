import { createSerwistRoute } from "@serwist/turbopack";

const revision = `${Date.now()}__${Math.floor(Math.random() * 100000)}`;

export const {
  dynamic,
  dynamicParams,
  revalidate,
  generateStaticParams,
  GET,
} = createSerwistRoute({
  swSrc: "app/sw.ts",
  additionalPrecacheEntries: [{ url: "/offline", revision }],
  globIgnores: ["**/node_modules/**/*", "public/flags/**/*"],
  useNativeEsbuild: true,
});
