package main

import (
	"log/slog"
	"net/http"
	"time"

	"example.com/api/internal/app"
)

func main() {
	server := &http.Server{
		Addr:              ":8080",
		Handler:           app.Handler(),
		ReadHeaderTimeout: 5 * time.Second,
	}
	slog.Error("stopped", "error", server.ListenAndServe())
}
