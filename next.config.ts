import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Все экраны за входом и зависят от пользователя, поэтому предварительный
  // рендер (cacheComponents) отключён: он несовместим с проверкой сессии Supabase.
  // Фото для распознавания приходит в серверное действие; клиент сжимает его примерно до 0,3 МБ.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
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
