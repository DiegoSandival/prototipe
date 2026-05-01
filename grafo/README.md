# Supergrafo

Editor 3D minimalista de estructuras jerarquicas con Three.js servido por un HTTP server en Go.

## Ejecutar

```bash
go run ./cmd/server
```

Abrir `http://localhost:8080`.

## MVP actual

- Crear raiz y nodos hijos.
- Seleccionar nodos con click.
- Renombrar con doble click o `R`.
- Eliminar ramas con confirmacion.
- Mover nodos entre ramas con drag and drop sobre otro nodo.
- Copiar direccion del nodo con `C`.
- Pegar direccion desde portapapeles con `V`.
- Navegar por direccion desde el campo inferior.
- Guardar y cargar JSON.
- Cambiar el eje de trabajo con `X`, `Y`, `Z`.

## Notas

- El layout mantiene un eje principal fijo para evitar deformaciones impredecibles.
- La persistencia local usa `localStorage`.
- Esta primera version modela un arbol jerarquico; la generalizacion a grafo mas libre queda para iteraciones posteriores.