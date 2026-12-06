import type { Metadata } from "next";

export const metadata: Metadata = { title: "Two-step sign-in" };

export default function TwoFactorLayout({ children }: LayoutProps<"/login/two-factor">) {
  return children;
}
