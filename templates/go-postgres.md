---
title: "Template: Go with Postgres"
version: "4.6.0"
updated: "2026-12-26"
tier: 2
---

# Go with Postgres Template

Adds a database to the [Go API template](go-api.md), with pgx, sqlc, and goose. CI runs the tests on this
page against a real Postgres.

1. Create the files below, and make the [changes](#changes) to the files of the API.
2. Install [sqlc 1.32.0](https://docs.sqlc.dev/en/latest/overview/install.html), and run `sqlc generate`. It
   writes Go code to `internal/db` from your SQL. Commit that code.
3. Add the modules:

   ```sh
   go get github.com/jackc/pgx/v5@v5.14.0
   go get github.com/pressly/goose/v3@v3.30.2
   go mod tidy
   ```

4. Set `DATABASE_URL` in the environment. The tests create one database for each test on that server, and drop
   it at the end, so the user needs permission to create databases.
5. Run `just openapi`, because the API has two new routes, and then `just ci`.

Run `sqlc generate` again after you change a query or a migration. sqlc reads the schema from the migrations,
so it needs no database.

The API applies the migrations when it starts. goose takes a lock, so instances that start together wait for
each other.

In CI, start a Postgres service, set `DATABASE_URL`, and add these steps, so that old generated code fails:

```yaml
- uses: sqlc-dev/setup-sqlc@bac53b7fb28c039a6c7f5736fd1e89744021bdd6 # v5.0.0
  with:
    sqlc-version: "1.32.0"
- run: sqlc diff
```

With Neon, use the direct connection string, because the process keeps its own pool, and the migration lock
does not work through a transaction pooler. Keep `sslmode=verify-full` in it. The connection offers the
[post-quantum key exchange](../stack/security.md#post-quantum-key-exchange) without any setting.

## Code

### `sqlc.yaml`

```yaml
version: "2"
sql:
  - engine: postgresql
    schema: internal/db/migrations
    queries: internal/db/queries
    gen:
      go:
        package: db
        out: internal/db
        sql_package: pgx/v5
        overrides:
          - db_type: timestamptz
            go_type: time.Time
```

### `internal/db/migrations/0001_notes.sql`

```sql
-- +goose Up
create table notes (
    id bigint generated always as identity primary key,
    text text not null check (char_length(text) between 1 and 500),
    created_at timestamptz not null default now()
);

-- +goose Down
drop table notes;
```

### `internal/db/queries/notes.sql`

```sql
-- name: CreateNote :one
insert into notes (text) values ($1)
returning id, text, created_at;

-- name: ReadNote :one
select id, text, created_at from notes where id = $1;
```

### `internal/db/connect.go`

```go
// Package db has the Postgres pool, the migrations, and the queries that sqlc generates.
package db

import (
	"context"
	"embed"
	"fmt"
	"io/fs"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/pressly/goose/v3/lock"
)

//go:embed migrations/*.sql
var migrations embed.FS

// Connect opens the pool and applies the migrations.
func Connect(ctx context.Context, url string) (*pgxpool.Pool, error) {
	config, err := pgxpool.ParseConfig(url)
	if err != nil {
		return nil, fmt.Errorf("read DATABASE_URL: %w", err)
	}
	// Every instance has its own pool; keep the sum below the database limit.
	config.MaxConns = 5
	config.ConnConfig.ConnectTimeout = 3 * time.Second
	config.AfterConnect = readTimesAsUTC
	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		return nil, fmt.Errorf("open the pool: %w", err)
	}
	if err := migrate(ctx, pool); err != nil {
		pool.Close()
		return nil, fmt.Errorf("apply migrations: %w", err)
	}
	return pool, nil
}

// pgx returns times in the zone of the computer, so the API would answer differently on
// each one.
func readTimesAsUTC(_ context.Context, connection *pgx.Conn) error {
	connection.TypeMap().RegisterType(&pgtype.Type{
		Name:  "timestamptz",
		OID:   pgtype.TimestamptzOID,
		Codec: &pgtype.TimestamptzCodec{ScanLocation: time.UTC},
	})
	return nil
}

func migrate(ctx context.Context, pool *pgxpool.Pool) error {
	files, err := fs.Sub(migrations, "migrations")
	if err != nil {
		return err
	}
	// goose does not lock by default. With the lock, instances that start together wait.
	locker, err := lock.NewPostgresSessionLocker()
	if err != nil {
		return err
	}
	connection := stdlib.OpenDBFromPool(pool)
	defer func() { _ = connection.Close() }()
	provider, err := goose.NewProvider(goose.DialectPostgres, connection, files,
		goose.WithSessionLocker(locker))
	if err != nil {
		return err
	}
	_, err = provider.Up(ctx)
	return err
}
```

### `internal/notes/notes.go`

```go
// Package notes is an example feature that stores data in Postgres.
package notes

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/jackc/pgx/v5"

	"example.com/api/internal/db"
)

// Note is what the API returns, separate from the row in the database.
type Note struct {
	ID        int64     `json:"id"`
	Text      string    `json:"text"`
	CreatedAt time.Time `json:"created_at"`
}

type createInput struct {
	Body struct {
		Text string `json:"text" minLength:"1" maxLength:"500"`
	}
}

type readInput struct {
	ID int64 `path:"id"`
}

type output struct {
	Body Note
}

// Register adds the routes of this feature.
func Register(api huma.API, queries *db.Queries) {
	huma.Register(api, huma.Operation{
		OperationID:   "create-note",
		Method:        http.MethodPost,
		Path:          "/notes",
		Summary:       "Create a note",
		DefaultStatus: http.StatusCreated,
	}, func(ctx context.Context, input *createInput) (*output, error) {
		text := strings.TrimSpace(input.Body.Text)
		if text == "" {
			return nil, huma.Error422UnprocessableEntity("text must have 1 to 500 characters")
		}
		row, err := queries.CreateNote(ctx, text)
		if err != nil {
			return nil, fmt.Errorf("insert note: %w", err)
		}
		return &output{Body: Note(row)}, nil
	})

	huma.Register(api, huma.Operation{
		OperationID: "read-note",
		Method:      http.MethodGet,
		Path:        "/notes/{id}",
		Summary:     "Read a note",
		Errors:      []int{http.StatusNotFound},
	}, func(ctx context.Context, input *readInput) (*output, error) {
		row, err := queries.ReadNote(ctx, input.ID)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, huma.Error404NotFound("the note was not found")
		}
		if err != nil {
			return nil, fmt.Errorf("select note: %w", err)
		}
		return &output{Body: Note(row)}, nil
	})
}
```

## Changes

Remove the lines with `-`, and add the lines with `+`. CI applies these blocks too.

### Change `internal/config/config.go`

```diff
 import (
+	"errors"
 	"fmt"
@@
 type Config struct {
-	Port uint16
+	Port        uint16
+	DatabaseURL string
 }
@@
 	}
-	return Config{Port: uint16(number)}, nil
+	databaseURL := os.Getenv("DATABASE_URL")
+	if databaseURL == "" {
+		return Config{}, errors.New("DATABASE_URL is missing")
+	}
+	return Config{Port: uint16(number), DatabaseURL: databaseURL}, nil
 }
```

### Change `internal/app/app.go`

```diff
 	"github.com/danielgtaylor/huma/v2/adapters/humago"
+	"github.com/jackc/pgx/v5/pgxpool"

 	"example.com/api/internal/clock"
+	"example.com/api/internal/db"
+	"example.com/api/internal/notes"
 )
@@
 // Handler is what main serves and what tests call.
-func Handler() http.Handler {
-	router, _ := routes()
+func Handler(pool *pgxpool.Pool) http.Handler {
+	router, _ := routes(db.New(pool))
 	router.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
@@
 func OpenAPI() *huma.OpenAPI {
-	_, api := routes()
+	_, api := routes(nil)
 	return api.OpenAPI()
@@
-func routes() (*http.ServeMux, huma.API) {
+func routes(queries *db.Queries) (*http.ServeMux, huma.API) {
 	router := http.NewServeMux()
@@
-	clock.Register(huma.NewGroup(api, "/api"))
+	group := huma.NewGroup(api, "/api")
+	clock.Register(group)
+	notes.Register(group, queries)
 	return router, api
```

### Change `cmd/api/main.go`

```diff
 	"example.com/api/internal/config"
+	"example.com/api/internal/db"
 )
@@
+	pool, err := db.Connect(ctx, settings.DatabaseURL)
+	if err != nil {
+		return err
+	}
+	defer pool.Close()
+
 	server := &http.Server{
 		Addr:    fmt.Sprintf(":%d", settings.Port),
-		Handler: app.Handler(),
+		Handler: app.Handler(pool),
 		// Without these limits, a slow client holds a connection forever.
```

### Change `internal/app/app_test.go`

These tests do not use the database, so they have no pool.

```diff
 func handler() http.Handler {
-	return Handler()
+	return Handler(nil)
 }
@@
 func TestAnUnexpectedErrorStaysInTheLog(t *testing.T) {
-	router, api := routes()
+	router, api := routes(nil)
 	huma.Get(api, "/fails", func(context.Context, *struct{}) (*struct{}, error) {
```

## Tests

### `internal/dbtest/dbtest.go`

```go
// Package dbtest gives each test its own database, with the migrations applied.
package dbtest

import (
	"context"
	"crypto/rand"
	"net/url"
	"os"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"example.com/api/internal/db"
)

// New creates a database next to the one in DATABASE_URL, and drops it after the test.
func New(t *testing.T) *pgxpool.Pool {
	t.Helper()
	server := os.Getenv("DATABASE_URL")
	if server == "" {
		t.Fatal("set DATABASE_URL to a Postgres where the tests can create databases")
	}
	address, err := url.Parse(server)
	if err != nil {
		t.Fatal(err)
	}
	name := "test_" + strings.ToLower(rand.Text())
	execute(t, t.Context(), server, "create database "+name)
	address.Path = "/" + name
	pool, err := db.Connect(t.Context(), address.String())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		pool.Close()
		// The context of the test has already ended here.
		execute(t, context.Background(), server, "drop database "+name)
	})
	return pool
}

func execute(t *testing.T, ctx context.Context, server, statement string) {
	t.Helper()
	connection, err := pgx.Connect(ctx, server)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = connection.Close(ctx) }()
	if _, err := connection.Exec(ctx, statement); err != nil {
		t.Fatal(err)
	}
}
```

### `internal/app/notes_test.go`

```go
package app

import (
	"net/http"
	"strings"
	"testing"

	"example.com/api/internal/dbtest"
)

func TestReadsBackACreatedNote(t *testing.T) {
	handler := Handler(dbtest.New(t))
	status, created := send(t, handler, http.MethodPost, "/api/notes", `{"text":" hello "}`)
	// The "Z" proves that the time is in UTC.
	if status != http.StatusCreated ||
		!strings.Contains(created, `"text":"hello"`) || !strings.Contains(created, `Z"`) {
		t.Fatalf("got %d %s", status, created)
	}
	status, read := send(t, handler, http.MethodGet, "/api/notes/1", "")
	if status != http.StatusOK || read != created {
		t.Errorf("got %d %s, want %s", status, read, created)
	}
}

func TestRejectsABlankNote(t *testing.T) {
	handler := Handler(dbtest.New(t))
	for _, body := range []string{`{"text":""}`, `{"text":"  "}`, `{}`} {
		status, answer := send(t, handler, http.MethodPost, "/api/notes", body)
		if status != http.StatusUnprocessableEntity {
			t.Errorf("%s: got %d %s", body, status, answer)
		}
	}
}

func TestUnknownNoteIsNotFound(t *testing.T) {
	status, body := send(t, Handler(dbtest.New(t)), http.MethodGet, "/api/notes/1", "")
	if status != http.StatusNotFound || !strings.Contains(body, "the note was not found") {
		t.Errorf("got %d %s", status, body)
	}
}
```
