import "./globals.css";

export const metadata = {
  title: "Test CRUD App — Next.js + Express + MySQL",
  description: "Small test CRUD application: Next.js frontend, Express API, MySQL database.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
