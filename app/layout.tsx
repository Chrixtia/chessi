import "@fontsource-variable/nunito";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import "./motion.css";
export const metadata = {
  icons: { icon: "/chessi-192.png", apple: "/chessi-192.png" },
  title: "Chessi • Chess puzzles",
  description:
    "Practice chess tactics with local Stockfish coaching and explore your puzzle journey.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
