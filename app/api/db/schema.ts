import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

// Tabla opcional de usuarios (si vinculas cuentas, como Discord)
export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull(),
  discordId: text('discord_id').unique(),
  discordAvatar: text('discord_avatar'),
  pointsBalance: integer('points_balance').default(0).notNull(),
  isGuest: integer('is_guest', { mode: 'boolean' }).default(true).notNull(), // Identifica si es invitado
  createdAt: text('created_at')
    .default(sql`(CURRENT_TIMESTAMP)`)
    .$defaultFn(() => new Date().toISOString())
    .notNull(),
});

// Tabla central de puntuaciones y partidas
export const scores = sqliteTable('scores', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: integer('user_id').references(() => users.id), // Opcional si permites invitados
  playerName: text('player_name').notNull(),
  gameId: text('game_id').notNull(), // Ej: 'snake', 'memory', 'clicker', 'main-event'
  score: integer('score').notNull(), // Puntuación clásica del juego
  pointsEarned: integer('points_earned').default(0).notNull(), // Puntos generados (si aplica al Main Event)
  createdAt: text('created_at')
    .default(sql`(CURRENT_TIMESTAMP)`)
    .$defaultFn(() => new Date().toISOString())
    .notNull(),
});

export const credits = sqliteTable('credits', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: text('user_id').notNull().references(() => users.discordId),
  quantity: integer('quantity').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(() => new Date()),
});