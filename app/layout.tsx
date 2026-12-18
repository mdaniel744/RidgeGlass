import "./globals.css";
import "./shop.css";
import "./responsive.css";
import "./navigation.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
