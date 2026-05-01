package main

import (
	"log"
	"net/http"
	"strings"
)

func mountStatic(mux *http.ServeMux, route, dir string) {
	if route == "/" {
		mux.Handle(route, http.FileServer(http.Dir(dir)))
		return
	}

	trimmed := strings.TrimSuffix(route, "/")
	mux.Handle(trimmed, http.RedirectHandler(trimmed+"/", http.StatusMovedPermanently))
	mux.Handle(trimmed+"/", http.StripPrefix(trimmed+"/", http.FileServer(http.Dir(dir))))
}

func main() {
	mux := http.NewServeMux()

	mountStatic(mux, "/", "./EmojiBattleRoyale")
	mountStatic(mux, "/emoji/", "./Emoji")
	mountStatic(mux, "/battle/", "./EmojiBattleRoyale")
	mountStatic(mux, "/web/", "./web")
	mountStatic(mux, "/observatorio/", "./ObservatorioVivo")
	mountStatic(mux, "/portales/", "./PortalesRituales")

	log.Println("Servidor activo en: http://localhost:8080")
	log.Println("Ruta nueva disponible en: http://localhost:8080/observatorio/")
	log.Println("Prototipo nuevo disponible en: http://localhost:8080/portales/")

	err := http.ListenAndServe(":8080", mux)
	if err != nil {
		log.Fatal(err)
	}
}
