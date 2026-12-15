import "./globals.css";

export const metadata = {
  title: "AI Video Academy — Master AI Video Creation Today",
  description:
    "Learn to create stunning AI videos, cinematic stories and commercials with premium video tutorials, PDF guides and downloads.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
