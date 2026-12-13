// app/api/guest/route.ts
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';
import crypto from 'crypto';

export async function GET() {
  const cookieStore = await cookies();
  const guestId = cookieStore.get('guest_user_id')?.value;

  let user = null;

  if (guestId && !Number.isNaN(Number(guestId))) {
    // Intentar buscar al usuario en la base de datos por su ID de cookie
    const existing = await db.select().from(users).where(eq(users.id, Number(guestId)));
    if (existing.length > 0) {
      user = existing[0];
    }
  }

  // Si no hay cookie válida o el usuario no existe en SQLite, lo creamos
  if (!user) {
    const randomSuffix = crypto.randomBytes(2).toString('hex');
    const [newGuest] = await db.insert(users).values({
      username: `Guest_${randomSuffix}`,
      isGuest: true,
    }).returning();

    user = newGuest;

    // Asignar la cookie de forma oficial y segura en el Route Handler
    cookieStore.set({
      name: 'guest_user_id',
      value: String(newGuest.id),
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30, // 30 días
      path: '/',
    });
  }

  return NextResponse.json({ success: true, user });
}