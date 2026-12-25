import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Все экраны за входом и зависят от пользователя, поэтому предварительный
  // рендер (cacheComponents) отключён: он несовместим с проверкой сессии Supabase.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
