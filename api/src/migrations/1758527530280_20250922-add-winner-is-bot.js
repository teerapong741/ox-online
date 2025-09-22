/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
  pgm.addColumn('matches', {
    winner_is_bot: { type: 'boolean', notNull: true, default: false },
  });

  pgm.sql(`
    UPDATE matches m
    SET winner_is_bot = true
    WHERE m.mode = 'bot'
      AND m.status = 'finished'
      AND m.winner_user_id IS NULL
      AND EXISTS (
        SELECT 1
        FROM match_participants mp
        WHERE mp.match_id = m.id
          AND mp.is_bot = true
      );
  `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropColumn('matches', 'winner_is_bot');
};
