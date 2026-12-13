import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { db } from '../db';
import { scores, users } from '../db/schema';
import { eq, desc } from 'drizzle-orm';

export async function GET() {
  try {
    const cookieStore = await cookies();
    const guestId = cookieStore.get('guest_user_id')?.value;

    if (!guestId || Number.isNaN(Number(guestId))) {
      return NextResponse.json({
        success: true,
        profile: {
          username: 'Invitado',
          pointsBalance: 0,
          gamesPlayed: 0,
          bestScore: 0,
          recentScores: [],
        },
      });
    }

    const [user] = await db.select().from(users).where(eq(users.id, Number(guestId)));
    if (!user) {
      return NextResponse.json({
        success: true,
        profile: {
          username: 'Invitado',
          pointsBalance: 0,
          gamesPlayed: 0,
          bestScore: 0,
          recentScores: [],
        },
      });
    }

    const userScores = await db
      .select()
      .from(scores)
      .where(eq(scores.userId, user.id))
      .orderBy(desc(scores.score));

    const bestScore = userScores.length > 0 ? userScores[0].score : 0;

    return NextResponse.json({
      success: true,
      profile: {
        id: user.id,
        username: user.username,
        pointsBalance: user.pointsBalance,
        gamesPlayed: userScores.length,
        bestScore,
        recentScores: userScores,
      },
    });
  } catch (error) {
    console.error('Error al cargar el perfil:', error);
    return NextResponse.json({ success: false, error: 'Error al cargar el perfil' }, { status: 500 });
  }
}
