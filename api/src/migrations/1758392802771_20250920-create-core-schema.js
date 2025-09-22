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
      // ---------- Enums ----------
  pgm.createType('match_status', ['pending', 'playing', 'finished', 'aborted']);
  pgm.createType('match_mode', ['bot', 'duel']);
  pgm.createType('side', ['X', 'O']);
  pgm.createType('bot_difficulty', ['easy', 'medium', 'hard']);

  // ---------- Users / Identities / Stats ----------
  pgm.createTable('users', {
    id: 'id',
    email: { type: 'text', unique: true },
    display_name: { type: 'varchar(100)' },
    avatar_url: { type: 'text' },
    elo_rating: { type: 'integer', notNull: true, default: 1000 },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('users', 'created_at');

  pgm.createTable('user_identities', {
    id: 'id',
    user_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    provider: { type: 'text', notNull: true },
    provider_user_id: { type: 'text', notNull: true },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('user_identities', 'user_identities_provider_uid_uniq', {
    unique: ['provider', 'provider_user_id'],
  });
  pgm.createIndex('user_identities', 'user_id');

  pgm.createTable('user_stats', {
    user_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    games_played: { type: 'integer', notNull: true, default: 0 },
    wins: { type: 'integer', notNull: true, default: 0 },
    losses: { type: 'integer', notNull: true, default: 0 },
    draws: { type: 'integer', notNull: true, default: 0 },
    current_streak: { type: 'integer', notNull: true, default: 0 },
    best_streak: { type: 'integer', notNull: true, default: 0 },
    last_match_at: { type: 'timestamp' },
    last_elo: { type: 'integer' },
  });
  pgm.addConstraint('user_stats', 'user_stats_pk', { primaryKey: 'user_id' });

  // ---------- Matches / Participants / Moves ----------
  pgm.createTable('matches', {
    id: 'id',
    mode: { type: 'match_mode', notNull: true },
    status: { type: 'match_status', notNull: true },
    created_by: { type: 'integer', notNull: true, references: 'users' },
    started_at: { type: 'timestamp' },
    ended_at: { type: 'timestamp' },
    winner_user_id: { type: 'integer', references: 'users' },
    turn_user_id: { type: 'integer', references: 'users' },
    board_state: { type: 'char(9)', notNull: true, default: '_________' },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('matches', 'created_at');
  pgm.createIndex('matches', 'status');
  pgm.addConstraint('matches', 'matches_board_state_valid', {
    check: "board_state ~ '^[XO_]{9}$'",
  });

  pgm.createTable('match_participants', {
    match_id: { type: 'integer', notNull: true, references: 'matches', onDelete: 'CASCADE' },
    user_id: { type: 'integer', references: 'users', onDelete: 'CASCADE' },
    side: { type: 'side', notNull: true },
    is_bot: { type: 'boolean', notNull: true, default: false },
    bot_difficulty: { type: 'bot_difficulty' },
    joined_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });
  
  pgm.addConstraint('match_participants', 'match_participants_pk', {
    primaryKey: ['match_id', 'side'],
  });
  pgm.createIndex('match_participants', ['match_id', 'user_id']);

  pgm.createTable('match_moves', {
    match_id: { type: 'integer', notNull: true, references: 'matches', onDelete: 'CASCADE' },
    move_no: { type: 'integer', notNull: true },
    cell_index: { type: 'smallint', notNull: true },
    side: { type: 'side', notNull: true },
    made_by: { type: 'integer', references: 'users', onDelete: 'SET NULL' },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('match_moves', 'match_moves_pk', { primaryKey: ['match_id', 'move_no'] });
  pgm.addConstraint('match_moves', 'match_moves_cell_range', {
    check: 'cell_index >= 0 AND cell_index <= 8',
  });
  pgm.addConstraint('match_moves', 'match_moves_cell_unique', {
    unique: ['match_id', 'cell_index'],
  });

  // ---------- Elo Rating History ----------
  pgm.createTable('rating_history', {
    id: 'id',
    user_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    match_id: { type: 'integer', references: 'matches', onDelete: 'SET NULL' },
    rating_before: { type: 'integer', notNull: true },
    rating_after: { type: 'integer', notNull: true },
    delta: { type: 'smallint', notNull: true },
    created_at: { type: 'timestamp', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('rating_history', ['user_id', 'created_at']);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropTable('rating_history');
  pgm.dropTable('match_moves');
  pgm.dropTable('match_participants');
  pgm.dropTable('matches');
  pgm.dropTable('user_stats');
  pgm.dropTable('user_identities');
  pgm.dropTable('users');
  pgm.dropType('bot_difficulty');
  pgm.dropType('side');
  pgm.dropType('match_mode');
  pgm.dropType('match_status');
};
