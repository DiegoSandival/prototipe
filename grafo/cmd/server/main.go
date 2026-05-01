package main

import (
	"log"
	"net/http"
	"os"
	"path/filepath"
)

func main() {
	webRoot := filepath.Clean("web")
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	fileServer := http.FileServer(http.Dir(webRoot))

	http.HandleFunc("/", func(writer http.ResponseWriter, request *http.Request) {
		path := filepath.Join(webRoot, filepath.Clean(request.URL.Path))
		if request.URL.Path == "/" {
			http.ServeFile(writer, request, filepath.Join(webRoot, "index.html"))
			return
		}

		if info, err := os.Stat(path); err == nil && !info.IsDir() {
			fileServer.ServeHTTP(writer, request)
			return
		}

		http.ServeFile(writer, request, filepath.Join(webRoot, "index.html"))
	})

	log.Printf("serving %s on http://localhost:%s", webRoot, port)
	if err := http.ListenAndServe(":"+port, nil); err != nil {
		log.Fatal(err)
	}
}
