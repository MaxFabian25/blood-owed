/* What Blood calls in native.c. The C compiler compares this file with native.c, and a Blood test compares it with the declarations in Blood. */
#ifndef OWED_NATIVE_H
#define OWED_NATIVE_H

#include <stddef.h>
#include <stdint.h>

#include <sqlite3.h>

sqlite3 *owed_db_open(const uint8_t *path, size_t n);
void owed_db_close(sqlite3 *db);
int64_t owed_db_changes(sqlite3 *db);
sqlite3_stmt *owed_db_prepare(sqlite3 *db, const uint8_t *sql, size_t n);
int32_t owed_db_bind_text(sqlite3_stmt *st, int32_t at, const uint8_t *v, size_t n);
int32_t owed_db_bind_int(sqlite3_stmt *st, int32_t at, int64_t v);
int32_t owed_db_step(sqlite3_stmt *st);
int64_t owed_db_int(sqlite3_stmt *st, int32_t at);
size_t owed_db_text(sqlite3_stmt *st, int32_t at, uint8_t *dst, size_t cap);
void owed_db_finalize(sqlite3_stmt *st);

#endif
