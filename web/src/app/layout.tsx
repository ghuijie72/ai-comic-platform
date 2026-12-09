import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "画境 Studio · AI 漫剧创作",
  description: "从灵感设定到分镜成片，创作属于你的 AI 漫剧。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
