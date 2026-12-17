// components/UsernameModal.tsx
'use client';
import { useState } from 'react';
import type { GuestUser } from '../page';

interface UsernameModalProps {
  initialUsername?: string;
  allowClose?: boolean;
  onSuccess: (user: GuestUser) => void;
  onClose?: () => void;
}

export default function UsernameModal({
  initialUsername = '',
  allowClose = false,
  onSuccess,
  onClose,
}: UsernameModalProps) {
  const [username, setUsername] = useState<string>(initialUsername);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = username.trim().replace(/\s+/g, ' ');

    if (cleaned.length < 2) {
      setErrorMsg('Escribe al menos 2 caracteres para tu nombre.');
      return;
    }
    if (cleaned.length > 24) {
      setErrorMsg('El nombre no puede superar los 24 caracteres.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleaned }),
      });

      const data = await res.json();
      if (!res.ok || !data.success || !data.user) {
        setErrorMsg(data.error || 'No se pudo guardar el nombre de usuario.');
        return;
      }

      onSuccess(data.user);
    } catch (error) {
      console.error('Error al guardar el nombre:', error);
      setErrorMsg('Error de conexión con el servidor. Inténtalo de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-purple-500/40 rounded-3xl p-8 shadow-2xl shadow-purple-500/20 relative">
        {allowClose && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute top-4 right-4 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer"
          >
            ✕
          </button>
        )}

        <div className="text-center mb-6">
          <div className="text-5xl mb-3">🎮</div>
          <h2 className="text-2xl font-extrabold text-white">
            {allowClose ? 'Cambiar nombre de jugador' : '¡Bienvenido a MiniArcade!'}
          </h2>
          <p className="text-sm text-slate-400 mt-2">
            Elige un nombre de usuario para que los demás puedan identificarte en el Main Event y en el ranking.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="arcade-username" className="block text-xs uppercase tracking-wider text-slate-400 font-semibold mb-2">
              Tu nombre de usuario
            </label>
            <input
              id="arcade-username"
              type="text"
              autoFocus
              maxLength={24}
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Ej. ShadowFox, Ana99..."
              className="w-full bg-slate-950 border border-slate-700 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/40 rounded-2xl px-4 py-3.5 text-slate-100 text-base outline-none transition-all"
            />
            <div className="flex justify-between items-center mt-1.5 px-1">
              <span className="text-xs text-rose-400">{errorMsg || ''}</span>
              <span className="text-[11px] text-slate-500">{username.trim().length}/24</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || username.trim().length < 2}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-purple-600/30 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSubmitting
              ? 'Guardando...'
              : allowClose
                ? 'Guardar Nombre ✓'
                : 'Entrar a Jugar 🚀'}
          </button>
        </form>
      </div>
    </div>
  );
}
