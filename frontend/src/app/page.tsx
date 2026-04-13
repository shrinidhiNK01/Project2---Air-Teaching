import dynamic from 'next/dynamic'

// Dynamically import AirCanvas with no SSR because it uses window and navigator
const AirCanvas = dynamic(() => import('@/components/AirCanvas'), {
  ssr: false,
})

export default function Home() {
  return (
    <main className="main-container">
      <h1 className="main-title">Air Writing</h1>
      <AirCanvas />
    </main>
  )
}
