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
  pgm.addColumn('users', {
    role: { type: 'varchar(10)', notNull: true, default: 'user' },
  });
  pgm.createIndex('users', 'role');

  pgm.createTable('user_flags', {
    user_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    ranked_banned: { type: 'boolean', notNull: true, default: false },
    reason: { type: 'text' },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('user_flags', 'user_flags_pk', { primaryKey: 'user_id' });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropTable('user_flags');
  pgm.dropColumn('users', 'role');
};
