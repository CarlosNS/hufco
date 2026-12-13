# Hufco

**Cómo se encoge un texto, paso a paso.** Escribe una frase y mira cómo el algoritmo de Huffman la guarda en menos bits sin perder una letra.

**[Abrir Hufco](https://carlosns.github.io/hufco/)** · [In English](#in-english)

![El paso «Codificar»: la tabla de códigos junto al árbol, dibujado como una constelación](docs/captura.jpg)

## Qué puedes hacer

- **Seguir la lección** con tu propia frase: contar letras, unir grupos hasta formar el árbol, sacar los códigos, escribir los bits, leerlos de vuelta y medir cuánto te acercas al límite teórico.
- **Comprimir archivos de verdad** en formato `.huf`, recuperarlos y comparar el resultado con gzip.

Funciona en español y en inglés, también sin conexión después de la primera visita. Lo que escribes o abres no sale de tu navegador.

## De dónde viene

Hufco nació en 2016 como [trabajo de fin de grado](https://github.com/CarlosNS/TFG): un compresor de textos en castellano hecho en Java. Comprimía bien, pero su diccionario pesaba más que lo que ahorraba en textos cortos.

Esta versión está escrita de cero y cambia de objetivo. No quiere ganar a los compresores actuales, sino explicar una idea que muchos llevan dentro: ZIP, PNG, JPEG y MP3 usan códigos de Huffman.

| Texto de la memoria del TFG (14 691 bytes) | Tamaño, con diccionario |
|---|---|
| Hufco de 2016 | 21 908 bytes |
| Hufco de ahora | 9 087 bytes |
| gzip | 5 610 bytes |

gzip gana porque, además de usar Huffman, aprovecha los trozos que se repiten.

## Cómo está hecho

TypeScript sin dependencias en la web; Vite y Vitest solo para compilar y probar.

| Carpeta | Contenido |
|---|---|
| `src/engine` | El algoritmo y el formato de archivo, sin nada de pantalla |
| `src/lesson` | Los seis pasos y el dibujo del árbol |
| `src/files` | La pantalla de archivos, que trabaja en un hilo aparte |
| `src/texts` | Los textos en cada idioma |
| `docs/formato.md` | El formato `.huf`, explicado byte a byte |

Hace falta Node 18 o posterior:

```sh
npm install
npm run dev     # abre la web en modo desarrollo
npm test        # pasa las pruebas
npm run build   # compila en dist/
```

Para añadir un idioma, copia `src/texts/en.ts`, tradúcelo y regístralo en `src/texts/index.ts`. El botón de idioma alterna ahora entre dos, así que habría que convertirlo en una lista.

## Licencia

[MIT](LICENSE). Las fuentes Jersey 10 y VT323 tienen su propia licencia, la [SIL Open Font License](src/assets/OFL.txt).

## In English

Hufco shows, step by step, how the Huffman algorithm stores a text in fewer bits. Write a sentence and watch the tree grow, or compress real files and compare them with gzip. Everything happens in your browser, and it works offline after the first visit.

It began in 2016 as a final degree project in Java. This version is a rewrite whose aim is to explain the idea, not to beat modern compressors. The site is available in English and Spanish; the code is commented in English.
