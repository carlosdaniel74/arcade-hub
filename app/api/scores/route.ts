// app/api/scores/route.ts
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { db } from '../db';
import { scores, users } from '../db/schema'; // O tu ruta de schema
import { eq, and, desc } from 'drizzle-orm';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const game = searchParams.get('game'); // ej: 'snake', 'memory', o 'all'

  try {
    let data;

    if (game && game !== 'all') {
      data = await db
        .select()
        .from(scores)
        .where(eq(scores.gameId, game))
        .orderBy(desc(scores.score))
        .limit(10);
    } else {
      data = await db
        .select()
        .from(scores)
        .orderBy(desc(scores.score))
        .limit(10);
    }

    return NextResponse.json({ success: true, scores: data });
  } catch (error) {
    console.error('Error al cargar los scores:', error);
    return NextResponse.json({ success: false, error: 'Error al cargar los scores' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { gameId, score } = body;

    const numericScore = Number(score);
    if (!gameId || typeof gameId !== 'string' || !Number.isFinite(numericScore) || numericScore < 0) {
      return NextResponse.json({ success: false, error: 'Datos incompletos o inválidos' }, { status: 400 });
    }

    const cookieStore = await cookies();
    const guestId = cookieStore.get('guest_user_id')?.value;

    if (!guestId || Number.isNaN(Number(guestId))) {
      return NextResponse.json({ success: false, error: 'No hay sesión de usuario activa' }, { status: 401 });
    }

    const [user] = await db.select().from(users).where(eq(users.id, Number(guestId)));
    
    if (!user) {
      return NextResponse.json({ success: false, error: 'Usuario no encontrado' }, { status: 404 });
    }

    // 1. Buscar si ya existe un score para este usuario en este juego específico
    const existingScoreRecord = await db
      .select()
      .from(scores)
      .where(and(eq(scores.userId, user.id), eq(scores.gameId, gameId)));

    if (existingScoreRecord.length > 0) {
      const currentBestScore = existingScoreRecord[0].score;

      // 2. Si el nuevo puntaje es mayor al que ya tenía, lo actualizamos
      if (numericScore > currentBestScore) {
        await db
          .update(scores)
          .set({
            score: Math.floor(numericScore),
            playerName: user.username, // Por si cambió de nombre/se vinculó a Discord
            createdAt: new Date().toISOString(),
          })
          .where(eq(scores.id, existingScoreRecord[0].id));

        return NextResponse.json({ success: true, message: '¡Nuevo récord personal actualizado!' });
      }

      // Si no supera el récord anterior, no hacemos nada pero respondemos éxito
      return NextResponse.json({ success: true, message: 'Puntuación guardada, pero no supera tu récord.' });
    } else {
      // 3. Si es la primera vez que juega este juego, insertamos el registro
      await db.insert(scores).values({
        userId: user.id,
        playerName: user.username,
        gameId,
        score: Math.floor(numericScore),
        pointsEarned: 0,
      });

      return NextResponse.json({ success: true, message: 'Primera puntuación registrada correctamente.' });
    }
  } catch (error) {
    console.error('Error al procesar el score:', error);
    return NextResponse.json({ success: false, error: 'Error interno del servidor' }, { status: 500 });
  }
}