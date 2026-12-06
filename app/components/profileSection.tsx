// components/ProfileSection.tsx
'use client';

export default function ProfileSection() {
  return (
    <section>
      <h2 className="text-2xl font-semibold mb-6">Tus Puntos Generados y Perfil</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-gradient-to-br from-purple-900/30 to-slate-900 border border-purple-500/30 rounded-2xl p-6 shadow-lg">
          <span className="text-slate-400 text-sm">Balance Total</span>
          <p className="text-4xl font-extrabold text-purple-300 mt-2">450 🪙</p>
          <p className="text-xs text-slate-400 mt-1">Acumulados jugando en la plataforma</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
          <h3 className="font-semibold mb-2 text-slate-200">Estadísticas Rápidas</h3>
          <ul className="space-y-3 text-sm text-slate-400">
            <li className="flex justify-between border-b border-slate-800/60 pb-2">
              <span>Partidas jugadas:</span> 
              <span className="text-slate-200 font-medium">14</span>
            </li>
            <li className="flex justify-between">
              <span>Mejor puntuación global:</span> 
              <span className="text-purple-400 font-bold">2,100</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}