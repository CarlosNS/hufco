# Formato `.huf`, versión 1

Un archivo `.huf` contiene todo lo necesario para recuperar el original: no hace falta un diccionario aparte.
Los números de varios bytes van en orden *little-endian* (primero el byte menos significativo).

| Parte | Tamaño | Contenido |
|---|---|---|
| Firma | 4 bytes | `48 55 46 43`, las letras `HUFC` |
| Versión | 1 byte | `1` |
| Método | 1 byte | `0` = sin comprimir, `1` = Huffman |
| Tamaño original | 1 a 8 bytes | Grupos de 7 bits, primero el menos significativo. El bit alto vale 1 si sigue otro grupo |
| Comprobación | 4 bytes | CRC-32 del original, el mismo que usan ZIP y PNG |
| Tabla | variable | Solo con el método 1 |
| Datos | el resto | El original tal cual (método 0) o los códigos (método 1) |

El método 0 se usa cuando Huffman no ahorra espacio. Así un archivo nunca crece más que la cabecera.

## Tabla

Huffman trabaja con bytes, no con letras, y por eso admite cualquier archivo. La tabla dice cuántos bits ocupa el código de cada byte:

1. **Grupos (2 bytes):** el bit *g* vale 1 si se usa algún byte entre `16·g` y `16·g + 15`.
2. **Bytes de cada grupo usado (2 bytes por grupo):** el bit *i* vale 1 si se usa el byte `16·g + i`.
3. **Longitudes (4 bits por byte usado):** de 1 a 15, en orden de byte. En cada byte de la tabla va primero la mitad alta. Si el número de longitudes es impar, los últimos 4 bits son 0.

No se guardan los códigos, porque se deducen de las longitudes (*Huffman canónico*): se ordenan los bytes por longitud y, a igual longitud, por valor. El primero recibe el código 0. Cada uno de los siguientes suma 1 al anterior y añade ceros a la derecha hasta llegar a su longitud.

Las longitudes deben formar un árbol completo. La excepción es un archivo con un solo byte distinto, que usa el código `0`.

## Datos

Los códigos van seguidos, empezando por el bit más significativo de cada byte. El último byte se completa con ceros. Se deja de leer al alcanzar el tamaño original, así que no hace falta una marca de final.

## Archivos dañados

Un lector debe rechazar el archivo si la firma, la versión o el método no son conocidos, si la tabla no es válida, si faltan o sobran datos o si la comprobación no coincide.
