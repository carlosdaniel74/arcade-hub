import { db } from '..'; // tu instancia de Drizzle
import { scores } from '../schema';
import { eq, desc } from 'drizzle-orm';

/**
 * Obtiene la lista de mejores puntajes.
 * @param gameId - Si se pasa un string (ej: 'snake', 'memory'), filtra por ese juego. Si es 'all' o null, trae el ranking global.
 * @param limitCount - Cantidad máxima de resultados a retornar (por defecto 10).
 */
export async function getLeaderboard(gameId?: string | null, limitCount: number = 10) {
  try {
    if (gameId && gameId !== 'all') {
      // Consulta filtrada para un minijuego específico, ordenada de mayor a menor score
      return await db
        .select()
        .from(scores)
        .where(eq(scores.gameId, gameId))
        .orderBy(desc(scores.score))
        .limit(limitCount);
    } else {
      // Consulta global (todos los juegos), ordenada de mayor a menor score
      return await db
        .select()
        .from(scores)
        .orderBy(desc(scores.score))
        .limit(limitCount);
    }
  } catch (error) {
    console.error('Error al consultar el leaderboard:', error);
    throw new Error('No se pudo obtener la tabla de puntuaciones');
  }
}