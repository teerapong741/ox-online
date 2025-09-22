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
  pgm.addColumn('user_stats', {
    points: { type: 'integer', notNull: true, default: 0 },
    bot_win_streak: { type: 'integer', notNull: true, default: 0 },
  });
  pgm.createIndex('user_stats', 'points');

  pgm.createTable('points_history', {
    id: 'id',
    user_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    match_id: { type: 'integer', notNull: true, references: 'matches', onDelete: 'CASCADE' },
    delta: { type: 'integer', notNull: true },
    reason: { type: 'text' },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('points_history', 'uniq_points_user_match', { unique: ['user_id', 'match_id'] });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropConstraint('points_history', 'uniq_points_user_match');
  pgm.dropTable('points_history');
  pgm.dropColumn('user_stats', 'bot_win_streak');
  pgm.dropColumn('user_stats', 'points');
};
