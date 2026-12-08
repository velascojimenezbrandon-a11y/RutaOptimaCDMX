# RutaÓptima CDMX

## Descripción

RutaÓptima CDMX es una aplicación web para la optimización de recorridos en la red del Sistema de Transporte Colectivo Metro de la Ciudad de México mediante teoría de grafos y algoritmos de caminos mínimos.

## Modelo matemático

- Grafo no dirigido, conexo y ponderado.
- 195 vértices.
- 220 aristas.
- 183 conexiones ferroviarias.
- 37 conexiones de transbordo.
- 12 líneas del Metro.
- Matrices de adyacencia y ponderada de 195 × 195.
- Pesos expresados en segundos.

## Algoritmos implementados

- Dijkstra: cálculo de caminos mínimos.
- Floyd-Warshall: cálculo y validación de distancias mínimas entre todos los pares de vértices.
- Yen: cálculo de las K rutas simples de menor costo.

## Características

- Selección de estaciones de origen y destino.
- Cálculo de la ruta óptima.
- Comparación de rutas alternativas.
- Visualización interactiva del grafo.
- Instrucciones detalladas de viaje.
- Identificación de transbordos.
- Estimación del tiempo de recorrido.
- Bitácora de ejecución de Dijkstra.

## Tecnologías utilizadas

- HTML5
- CSS3
- JavaScript
- D3.js
- JSON
- CSV

## Instalación y ejecución local

1. Descargar el repositorio mediante Code > Download ZIP.
2. Descomprimir el archivo.
3. Abrir la carpeta en Visual Studio Code.
4. Instalar la extensión Live Server.
5. Abrir index.html con Live Server.

## Manual de uso

1. Seleccionar la línea y estación de origen.
2. Seleccionar la línea y estación de destino.
3. Presionar Calcular ruta óptima.
4. Consultar los resultados y las instrucciones.
5. Comparar y visualizar las rutas alternativas.

## Validación matemática

Se realizaron siete etapas de validación matemática y computacional.

- Verificación estructural del grafo.
- Validación de las líneas.
- Validación de transbordos.
- Validación matricial.
- Validación de Floyd-Warshall.
- Comparación de Dijkstra y Floyd-Warshall.
- Validación de rutas obtenidas mediante Yen.

Se compararon 38,025 distancias mínimas entre Dijkstra y Floyd-Warshall, obteniendo una coincidencia del 100 %.

## Limitaciones

Los tiempos de recorrido son estimaciones del modelo matemático. La aplicación no utiliza información en tiempo real sobre retrasos, cierres, saturación o interrupciones del servicio.

Las pruebas computacionales de Yen verifican la consistencia de las rutas obtenidas, pero no sustituyen una demostración formal de correctitud.

## Finalidad académica

El proyecto demuestra la aplicación de la teoría de grafos y la optimización combinatoria a un problema de movilidad urbana.
