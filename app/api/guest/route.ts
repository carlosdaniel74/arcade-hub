// app/api/guest/route.ts
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { db } from '../db';
import { scores, users } from '../db/schema';
import { eq } from 'drizzle-orm';

const MIN_USERNAME_LENGTH = 2;
const MAX_USERNAME_LENGTH = 24;

function normalizeUsername(raw: unknown): { valid: boolean; value: string; error?: string } {
  if (typeof raw !== 'string') {
    return { valid: false, value: '', error: 'El nombre de usuario debe ser texto.' };
  }
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < MIN_USERNAME_LENGTH) {
    return {
      valid: false,
      value: '',
      error: `El nombre debe tener al menos ${MIN_USERNAME_LENGTH} caracteres.`,
    };
  }
  if (cleaned.length > MAX_USERNAME_LENGTH) {
    return {
      valid: false,
      value: '',
      error: `El nombre no puede superar los ${MAX_USERNAME_LENGTH} caracteres.`,
    };
  }
  return { valid: true, value: cleaned };
}

export async function GET() {
  const cookieStore = await cookies();
  const guestId = cookieStore.get('guest_user_id')?.value;

  let user = null;

  if (guestId && !Number.isNaN(Number(guestId))) {
    const existing = await db.select().from(users).where(eq(users.id, Number(guestId)));
    if (existing.length > 0) {
      user = existing[0];
    }
  }

  // Si no hay cookie válida o el usuario no existe en SQLite, devolvemos null
  // para que el frontend solicite el nombre de usuario al entrar.
  return NextResponse.json({ success: true, user });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = normalizeUsername(body?.username);

    if (!parsed.valid) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }

    const cookieStore = await cookies();
    const guestId = cookieStore.get('guest_user_id')?.value;
    let existingUser = null;

    if (guestId && !Number.isNaN(Number(guestId))) {
      const rows = await db.select().from(users).where(eq(users.id, Number(guestId)));
      if (rows.length > 0) {
        existingUser = rows[0];
      }
    }

    if (existingUser) {
      const [updatedUser] = await db
        .update(users)
        .set({ username: parsed.value })
        .where(eq(users.id, existingUser.id))
        .returning();

      // Mantener el nombre sincronizado en los puntajes ya registrados del usuario
      await db
        .update(scores)
        .set({ playerName: parsed.value })
        .where(eq(scores.userId, existingUser.id));

      return NextResponse.json({ success: true, user: updatedUser });
    }

    const [newUser] = await db
      .insert(users)
      .values({
        username: parsed.value,
        isGuest: true,
      })
      .returning();

    cookieStore.set({
      name: 'guest_user_id',
      value: String(newUser.id),
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30, // 30 días
      path: '/',
    });

    return NextResponse.json({ success: true, user: newUser });
  } catch (error) {
    console.error('Error al registrar nombre de usuario:', error);
    return NextResponse.json(
      { success: false, error: 'No se pudo guardar el nombre de usuario.' },
      { status: 500 }
    );
  }
}
