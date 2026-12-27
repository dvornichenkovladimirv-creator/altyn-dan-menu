import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Все экраны за входом и зависят от пользователя, поэтому предварительный
  // рендер (cacheComponents) отключён: он несовместим с проверкой сессии Supabase.
  // Фото еды (около 0,3 МБ после сжатия) и бланки анализов (фото или PDF до 2,8 МБ) приходят в серверные действия.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  // Отчёт для врача: pdfkit читает файлы с диска, шрифты с кириллицей лежат в assets/fonts.
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/report/pdf": ["./assets/fonts/*.ttf"] },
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
