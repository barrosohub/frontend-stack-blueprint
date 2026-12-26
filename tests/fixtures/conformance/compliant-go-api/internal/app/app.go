package app

import "net/http"

func Handler() http.Handler {
	return http.NotFoundHandler()
}
