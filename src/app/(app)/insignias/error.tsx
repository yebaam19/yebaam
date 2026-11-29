'use client'

export default function BadgeLoadError({ retry }: { retry: () => void }) {
  return (
    <section className="container mx-auto px-4 py-8">
      <p role="alert">No pudimos cargar los reconocimientos.</p>
      <button type="button" onClick={retry} className="mt-2 underline">Reintentar</button>
    </section>
  )
}
