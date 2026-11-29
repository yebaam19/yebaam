const categories = [
  { label: 'Café & brunch', emoji: '☕', color: 'from-emerald-500 via-teal-500 to-cyan-600 -rotate-1' },
  { label: 'Hamburguesas', emoji: '🍔', color: 'from-orange-500 via-amber-500 to-yellow-500 rotate-1' },
  { label: 'Comida japonesa', emoji: '🍱', color: 'from-rose-500 via-pink-500 to-fuchsia-600 -rotate-2' },
]

export function HeroVisual() {
  return (
    <div className="relative hidden lg:flex lg:items-center lg:justify-center" aria-hidden="true">
      <div className="flex w-full max-w-sm flex-col gap-4 px-6 py-4">
        {categories.map(({ label, emoji, color }) => (
          <div key={label} className={`flex items-center gap-4 rounded-2xl bg-gradient-to-br p-5 text-white shadow-lg ${color}`}>
            <span className="rounded-xl bg-white/20 p-3 text-2xl">{emoji}</span>
            <span className="text-lg font-bold">{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
