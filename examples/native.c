/* The few calls of the computer's own SQLite that the example `system_outbox.blood` needs. */
#include <limits.h>
#include <sqlite3.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>

#include "native.h"

sqlite3 *owed_db_open(const uint8_t *path, size_t n) {
  char text[4096];
  sqlite3 *db = NULL;
  if (n == 0 || n >= sizeof text || memchr(path, 0, n) != NULL) return NULL;
  memcpy(text, path, n);
  text[n] = '\0';
  if (sqlite3_open_v2(text, &db, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE, NULL) != SQLITE_OK) {
    sqlite3_close_v2(db);
    return NULL;
  }
  /* SQLite lets waiting processes in by chance and not in turn, so 5 seconds were too short beside a busy writer. */
  sqlite3_busy_timeout(db, 30000);
  /* FULL waits for the disk at each commit. A Mac's disk answers too early without `fullfsync`. */
  if (sqlite3_exec(db, "PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA fullfsync = 1", NULL, NULL, NULL) != SQLITE_OK) {
    sqlite3_close_v2(db);
    return NULL;
  }
  return db;
}

void owed_db_close(sqlite3 *db) { sqlite3_close_v2(db); }

int64_t owed_db_changes(sqlite3 *db) { return sqlite3_changes(db); }

sqlite3_stmt *owed_db_prepare(sqlite3 *db, const uint8_t *sql, size_t n) {
  sqlite3_stmt *st = NULL;
  if (n > INT_MAX) return NULL;
  if (sqlite3_prepare_v2(db, (const char *)sql, (int)n, &st, NULL) != SQLITE_OK) return NULL;
  return st;
}

int32_t owed_db_bind_text(sqlite3_stmt *st, int32_t at, const uint8_t *v, size_t n) {
  return sqlite3_bind_text64(st, at, n > 0 ? (const char *)v : "", n, SQLITE_TRANSIENT, SQLITE_UTF8);
}

int32_t owed_db_bind_int(sqlite3_stmt *st, int32_t at, int64_t v) { return sqlite3_bind_int64(st, at, v); }

int32_t owed_db_step(sqlite3_stmt *st) { return sqlite3_step(st); }

int64_t owed_db_int(sqlite3_stmt *st, int32_t at) { return sqlite3_column_int64(st, at); }

/* The whole length of a text, of which at most `cap` bytes are copied. */
size_t owed_db_text(sqlite3_stmt *st, int32_t at, uint8_t *dst, size_t cap) {
  const unsigned char *text = sqlite3_column_text(st, at);
  int bytes = sqlite3_column_bytes(st, at);
  if (text == NULL || bytes <= 0) return 0;
  size_t n = (size_t)bytes;
  memcpy(dst, text, n < cap ? n : cap);
  return n;
}

void owed_db_finalize(sqlite3_stmt *st) { sqlite3_finalize(st); }
