import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Crazy Air Writing',
  description: 'Write in the air using your webcam, built with Next.js & FastAPI',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
