import { Inter, Hanken_Grotesk, Doto } from "next/font/google";
import "./globals.css";
import CursorFx from "@/components/CursorFx";

// Same idea as emergent.sh: grotesque headings, Inter body, dot-matrix labels.
const body = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-body", display: "swap" });
const heading = Hanken_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-heading", display: "swap" });
const special = Doto({ subsets: ["latin"], variable: "--font-special", display: "swap" });

export const metadata = {
  title: "Learn Stark AI Video Academy — Master AI Video Creation Today",
  openGraph: { images: [{ url: "/logo-full.webp", width: 1672, height: 941 }] },
  description:
    "Learn to create stunning AI videos, cinematic stories and commercials with premium video tutorials, PDF guides and downloads.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} ${special.variable}`}>
      <head>
        {/* lets CSS hide not-yet-revealed elements only when JavaScript is running */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js');if('serviceWorker' in navigator&&location.pathname.indexOf('/dashboard')===0)window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})" }} />
      </head>
      <body>
        <CursorFx />
        {children}
      </body>
    </html>
  );
}
