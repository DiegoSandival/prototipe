package main

import (
	"log"
	"net/http"
)

func main() {
	port := "8080"

	// Servimos los archivos estáticos desde el directorio actual
	fs := http.FileServer(http.Dir("."))
	http.Handle("/", fs)

	log.Printf("[Magia] El servidor alquímico está activo en http://localhost:%s", port)

	// Iniciamos el servidor
	err := http.ListenAndServe(":"+port, nil)
	if err != nil {
		log.Fatal(err)
	}
}
