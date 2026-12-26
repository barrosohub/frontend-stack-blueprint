---
title: "Template: Go API"
version: "4.6.0"
updated: "2026-12-26"
tier: 2
---

# Go API Template

A small HTTP API with every check of the [`go-api`](../profiles/go-api.json) profile. CI builds a project from
this page, runs its checks, and starts its image.

Go is the second choice for a new backend, after Rust. Read [when to use it](../rationale/why-go-second.md)
first. The reasons for each choice on this page are in [Go](../stack/go.md).

To use it:

1. Create the files below. Replace `example.com/api` with the path of your module, in the code and in
   `.golangci.yml`.
2. Create the module:

   ```sh
   go mod init example.com/api
   go mod edit -go=1.27.5
   go get github.com/danielgtaylor/huma/v2@v2.41.0
   go get -tool golang.org/x/vuln/cmd/govulncheck@v1.11.0
   go mod tidy
   ```

3. Install [golangci-lint 2.16.0](https://golangci-lint.run/docs/welcome/install/local/) and
   [just](https://just.systems/man/en/packages.html). The tests need a C compiler, because the race detector
   uses one. The API itself does not.
4. Run `just openapi`, which writes `openapi.json`. Commit it together with `go.mod` and `go.sum`.
5. Run `just ci`, then `go run ./cmd/api` and open <http://localhost:8080/api/clock/America/Sao_Paulo>.
6. Replace `internal/clock` with your first feature.

Need a React app too? See [below](#with-a-react-app). Need a database?
Add [Go with Postgres](go-postgres.md) after this works. For updates, copy the Go entries of the
[Dependabot template](dependabot.yml.md).

## Project

### `.golangci.yml`

```yaml
version: "2"

linters:
  default: standard
  enable:
    - bodyclose
    - contextcheck
    - depguard
    - errorlint
    - gosec
    - noctx
    - nolintlint
    - rowserrcheck
    - sloglint
    - sqlclosecheck
  settings:
    depguard:
      rules:
        banned:
          deny:
            - pkg: github.com/pkg/errors
              desc: use errors and fmt.Errorf
            - pkg: github.com/sirupsen/logrus
              desc: use log/slog
            - pkg: github.com/lib/pq
              desc: use github.com/jackc/pgx/v5
            - pkg: gorm.io
              desc: use sqlc with pgx
            - pkg: math/rand$
              desc: use math/rand/v2, or crypto/rand for a secret
    nolintlint:
      require-explanation: true
      require-specific: true

formatters:
  enable:
    - gofumpt
    - goimports
  settings:
    goimports:
      local-prefixes: [example.com/api]
```

### `justfile`

```just
# The same checks that CI runs.
ci: lint test vulnerabilities tidy

# Checks the formatting too, because .golangci.yml turns on two formatters.
lint:
    golangci-lint run

test:
    go test -race ./...

vulnerabilities:
    go tool govulncheck ./...

tidy:
    go mod tidy -diff

# Run after you change a route or a type that it uses, and commit the result.
openapi:
    UPDATE_OPENAPI=1 go test ./internal/app
```

### `.gitignore`

```text
.env
```

## Code

### `cmd/api/main.go`

```go
// Command api serves the HTTP API.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"example.com/api/internal/app"
	"example.com/api/internal/config"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	if err := run(); err != nil {
		slog.Error("stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	settings, err := config.FromEnv()
	if err != nil {
		return err
	}
	// Hosts stop a container with SIGTERM; Ctrl+C sends SIGINT.
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer stop()

	server := &http.Server{
		Addr:    fmt.Sprintf(":%d", settings.Port),
		Handler: app.Handler(),
		// Without these limits, a slow client holds a connection forever.
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       time.Minute,
	}
	stopped := make(chan error, 1)
	go func() { stopped <- server.ListenAndServe() }()
	slog.Info("listening", "address", server.Addr)

	select {
	case err := <-stopped:
		return fmt.Errorf("serve: %w", err)
	case <-ctx.Done():
	}
	slog.Info("shutting down")
	// Finishes the open requests. The limit is below the 10 seconds of Docker.
	deadline, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	if err := server.Shutdown(deadline); err != nil {
		return fmt.Errorf("shut down: %w", err)
	}
	if err := <-stopped; !errors.Is(err, http.ErrServerClosed) {
		return fmt.Errorf("serve: %w", err)
	}
	return nil
}
```

### `internal/config/config.go`

```go
// Package config reads the settings from the environment, once at startup.
package config

import (
	"fmt"
	"os"
	"strconv"
)

// Config has every setting of the application.
type Config struct {
	Port uint16
}

// FromEnv fails at startup, instead of on the first request that needs the value.
func FromEnv() (Config, error) {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	number, err := strconv.ParseUint(port, 10, 16)
	if err != nil {
		return Config{}, fmt.Errorf("PORT must be a port number: %w", err)
	}
	return Config{Port: uint16(number)}, nil
}
```

### `internal/app/app.go`

```go
// Package app builds the HTTP application, separate from main so that tests can call it.
package app

import (
	"io"
	"log/slog"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humago"

	"example.com/api/internal/clock"
)

// Also buffers the answer, so a route that streams must stay outside of it.
const requestTimeout = 10 * time.Second

// Handler is what main serves and what tests call.
func Handler() http.Handler {
	router, _ := routes()
	router.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, "ok")
	})
	// Rejects a form or a script on another site that acts with the cookies of the user.
	protected := http.NewCrossOriginProtection().Handler(router)
	return http.TimeoutHandler(protected, requestTimeout, "the request took too long")
}

// OpenAPI describes the routes, without starting anything.
func OpenAPI() *huma.OpenAPI {
	_, api := routes()
	return api.OpenAPI()
}

func routes() (*http.ServeMux, huma.API) {
	router := http.NewServeMux()
	config := huma.DefaultConfig("api", "0.1.0")
	// The contract is a file in the repository. The page with the documentation would load
	// scripts from another server, and the hook adds a "$schema" field to every response.
	config.OpenAPIPath, config.DocsPath, config.SchemasPath = "", "", ""
	config.CreateHooks = nil
	api := humago.New(router, config)
	api.UseMiddleware(logRequest)

	clock.Register(huma.NewGroup(api, "/api"))
	return router, api
}

func logRequest(ctx huma.Context, next func(huma.Context)) {
	start := time.Now()
	next(ctx)
	slog.InfoContext(ctx.Context(), "request",
		"method", ctx.Method(),
		"route", ctx.Operation().Path,
		"status", ctx.Status(),
		"duration_ms", time.Since(start).Milliseconds(),
	)
}
```

### `internal/app/errors.go`

```go
package app

import (
	"errors"
	"log/slog"
	"net/http"

	"github.com/danielgtaylor/huma/v2"
)

// Huma sends the text of an unexpected error to the client, which can show SQL or the
// name of a server. This keeps the cause in the log, and the client sees only the status.
func init() {
	huma.NewErrorWithContext = func(ctx huma.Context, status int, message string, causes ...error) huma.StatusError {
		if status < http.StatusInternalServerError {
			return huma.NewError(status, message, causes...)
		}
		slog.ErrorContext(ctx.Context(), message,
			"route", ctx.Operation().Path,
			"error", errors.Join(causes...),
		)
		return huma.NewError(status, "internal error")
	}
}
```

### `internal/clock/clock.go`

```go
// Package clock is an example feature. Each feature is one package with its own routes,
// types, and tests.
package clock

import (
	"context"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
)

// CurrentTime is the time in one time zone.
type CurrentTime struct {
	TimeZone      string    `json:"time_zone" example:"America/Sao_Paulo"`
	Now           time.Time `json:"now"`
	OffsetSeconds int       `json:"offset_seconds"`
}

type request struct {
	Area string `path:"area" example:"America"`
	City string `path:"city" example:"Sao_Paulo"`
}

type response struct {
	Body CurrentTime
}

// Register adds the routes of this feature.
func Register(api huma.API) {
	huma.Register(api, huma.Operation{
		OperationID: "current-time",
		Method:      http.MethodGet,
		Path:        "/clock/{area}/{city}",
		Summary:     "Read the time in a time zone",
		Errors:      []int{http.StatusNotFound},
	}, func(_ context.Context, input *request) (*response, error) {
		zone, err := time.LoadLocation(input.Area + "/" + input.City)
		if err != nil {
			return nil, huma.Error404NotFound("the time zone was not found")
		}
		return &response{Body: timeIn(zone, time.Now())}, nil
	})
}

func timeIn(zone *time.Location, now time.Time) CurrentTime {
	_, offset := now.In(zone).Zone()
	return CurrentTime{TimeZone: zone.String(), Now: now.UTC(), OffsetSeconds: offset}
}
```

## Tests

### `internal/clock/clock_test.go`

```go
package clock

import (
	"testing"
	"time"
)

func TestTimeInUsesTheOffsetOfTheZone(t *testing.T) {
	zone, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		t.Fatal(err)
	}
	if got := timeIn(zone, time.Unix(0, 0)).OffsetSeconds; got != -3*60*60 {
		t.Errorf("offset = %d, want -10800", got)
	}
}
```

### `internal/app/app_test.go`

```go
package app

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/danielgtaylor/huma/v2"
)

const contract = "../../openapi.json"

func handler() http.Handler {
	return Handler()
}

func send(t *testing.T, handler http.Handler, method, path, body string) (int, string) {
	t.Helper()
	request := httptest.NewRequestWithContext(t.Context(), method, path, strings.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, request)
	return recorder.Code, recorder.Body.String()
}

func TestHealth(t *testing.T) {
	status, body := send(t, handler(), http.MethodGet, "/health", "")
	if status != http.StatusOK || body != "ok" {
		t.Errorf("got %d %q", status, body)
	}
}

func TestClock(t *testing.T) {
	status, body := send(t, handler(), http.MethodGet, "/api/clock/America/Sao_Paulo", "")
	if status != http.StatusOK || !strings.Contains(body, `"time_zone":"America/Sao_Paulo"`) {
		t.Errorf("got %d %s", status, body)
	}
}

func TestUnknownZoneIsNotFound(t *testing.T) {
	status, body := send(t, handler(), http.MethodGet, "/api/clock/Nowhere/Town", "")
	var problem huma.ErrorModel
	if err := json.Unmarshal([]byte(body), &problem); err != nil {
		t.Fatal(err)
	}
	if status != http.StatusNotFound || problem.Detail != "the time zone was not found" {
		t.Errorf("got %d %s", status, body)
	}
}

func TestAnUnexpectedErrorStaysInTheLog(t *testing.T) {
	router, api := routes()
	huma.Get(api, "/fails", func(context.Context, *struct{}) (*struct{}, error) {
		return nil, errors.New("password authentication failed for user admin")
	})
	status, body := send(t, router, http.MethodGet, "/fails", "")
	if status != http.StatusInternalServerError || strings.Contains(body, "admin") {
		t.Errorf("got %d %s", status, body)
	}
}

func TestAnotherSiteCannotWrite(t *testing.T) {
	request := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/anything", nil)
	request.Header.Set("Sec-Fetch-Site", "cross-site")
	recorder := httptest.NewRecorder()
	handler().ServeHTTP(recorder, request)
	if recorder.Code != http.StatusForbidden {
		t.Errorf("got %d", recorder.Code)
	}
}

// Fails when openapi.json is stale. `just openapi` updates it.
func TestCommittedContractIsCurrent(t *testing.T) {
	current, err := json.MarshalIndent(OpenAPI(), "", "  ")
	if err != nil {
		t.Fatal(err)
	}
	current = append(current, '\n')
	if os.Getenv("UPDATE_OPENAPI") != "" {
		if err := os.WriteFile(contract, current, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	committed, err := os.ReadFile(contract)
	if err != nil {
		t.Fatal(err)
	}
	if string(committed) != string(current) {
		t.Error("openapi.json is stale; run `just openapi`")
	}
}
```

## CI

### `.github/workflows/ci.yml`

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-go@d8cbb8045d7f43706b9177cceb36c1f91a6644d5 # v7.1.0
        with:
          go-version-file: go.mod
      - uses: golangci/golangci-lint-action@7ea8a6a1a5d2fe712d3dd4b2c555144a110eb5b6 # v10.0.0
        with:
          version: v2.16.0
      - run: go test -race ./...
      - run: go tool govulncheck ./...
      - run: go mod tidy -diff

  image:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - run: docker build --tag api .

  secret-scan:
    name: Secret scan
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - name: Checkout with the whole history
        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false

      - name: Reject secrets in the code and its history
        run: >-
          docker run --rm --network none --volume "$PWD:/repo:ro"
          ghcr.io/betterleaks/betterleaks:v2.0.3@sha256:71cbc4c4a4e5778ee99f178c0ddd1cfd5c7df2619c95b159fe3514e0dab27cf3
          git /repo --redact
```

## Image

The binary needs no C library, so the image has only the binary, CA certificates, and time zones. It runs as
a non-root user, on x86-64 and on Arm.

### `Dockerfile`

```dockerfile
# syntax=docker/dockerfile:1
FROM --platform=$BUILDPLATFORM golang:1.27.5-trixie AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
ARG TARGETOS TARGETARCH
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -trimpath -ldflags="-s -w" -o /api ./cmd/api

FROM gcr.io/distroless/static-debian13:nonroot
COPY --from=build /api /api
EXPOSE 8080
ENTRYPOINT ["/api"]
```

### `.dockerignore`

```text
.env
.git
```

## With a React app

Follow [React and Rust in one repository](react-rust.md), with this API in `apps/api`. The web app needs no
change, because both APIs publish the same kind of contract. Two files differ. The root `package.json`:

```json
{
  "private": true,
  "packageManager": "pnpm@12.29.0",
  "scripts": {
    "contract": "cd apps/api && UPDATE_OPENAPI=1 go test ./internal/app && cd ../.. && pnpm --filter web contract"
  }
}
```

And the job `api` in `.github/workflows/ci.yml`:

```yaml
api:
  runs-on: ubuntu-latest
  timeout-minutes: 15
  defaults:
    run:
      working-directory: apps/api
  steps:
    - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
    - uses: actions/setup-go@d8cbb8045d7f43706b9177cceb36c1f91a6644d5 # v7.1.0
      with:
        go-version-file: apps/api/go.mod
        cache-dependency-path: apps/api/go.sum
    - uses: golangci/golangci-lint-action@7ea8a6a1a5d2fe712d3dd4b2c555144a110eb5b6 # v10.0.0
      with:
        version: v2.16.0
        working-directory: apps/api
    # Also fails when openapi.json is stale.
    - run: go test -race ./...
    - run: go tool govulncheck ./...
    - run: go mod tidy -diff
```

## Where to run it

- **For free:** your own server, published through
  [Cloudflare Tunnel](../guides/cost.md#a-free-host-for-a-backend).
- **Paid:** [Cloudflare Containers](../targets/cloudflare-containers.md), with the `wrangler.jsonc` and the
  Worker of the [Rust template](rust-api.md#cloudflare-containers). They start an image, in any language. We
  test them only with the Rust image.
- **Not on Workers.** Its [languages](https://developers.cloudflare.com/workers/languages/) are JavaScript,
  TypeScript, Python, and Rust. Go runs there only as WebAssembly.
