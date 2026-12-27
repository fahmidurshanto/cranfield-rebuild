import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  metadataBase: new URL("https://cranfieldcommonwealthtrustltd.com"),
  title: {
    default: "Cranfield Commonwealth Trust Limited",
    template: "%s | Cranfield Commonwealth Trust Limited",
  },
  description:
    "As a premier provider of business solutions and legal frameworks for resort developments, we empower the vacation ownership industry with innovative tools that enhance efficiency, increase appeal, and drive profitability.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
