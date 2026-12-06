// components/MainEventCard.tsx
'use client';

interface MainEventCardProps {
  onPlay: (gameId: string) => void;
}

export default function MainEventCard({ onPlay }: MainEventCardProps) {
  return (
    <div className="relative group rounded-3xl p-[2px] bg-gradient-to-r from-amber-500 via-purple-500 to-pink-500 shadow-2xl shadow-purple-500/20 mb-8 transition-all duration-300 hover:scale-[1.01]">
      <div className="bg-slate-900 rounded-[22px] p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
        
        {/* Efecto de brillo de fondo */}
        <div className="absolute -right-20 -top-20 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Información Principal */}
        <div className="flex items-start gap-5 relative z-10">
          <div className="text-5xl bg-slate-950 p-4 rounded-2xl border border-slate-800 shadow-inner">
            🔥
          </div>
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="bg-amber-500/10 text-amber-400 border border-amber-500/30 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full">
                ⭐ Main Event (Genera Puntos)
              </span>
              <span className="text-xs text-slate-400">Evento Activo</span>
            </div>
            <h3 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              Arena Clash: Batalla Estelar
            </h3>
            <p className="text-slate-400 text-sm md:text-base mt-2 max-w-xl">
              A diferencia de los demás minijuegos (que solo registran score), este modo competitivo otorga <strong className="text-amber-400">puntos canjeables</strong> directamente a tu balance global.
            </p>
          </div>
        </div>

        {/* Botón de Acción */}
        <button
          onClick={() => onPlay('main-event')}
          className="relative z-10 w-full md:w-auto bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold px-8 py-4 rounded-2xl shadow-lg transition-all transform active:scale-95 cursor-pointer whitespace-nowrap"
        >
          ¡Jugar Main Event! 🪙
        </button>
      </div>
    </div>
  );
}