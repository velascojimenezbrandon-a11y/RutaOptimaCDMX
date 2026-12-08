
function dijkstra(grafo, origen, destino) {
    const distancias = {};
    const anteriores = {};
    const visitados = new Set();
    const bitacora = [];

    for (const vertice of Object.keys(grafo)) {
        distancias[vertice] = Infinity;
        anteriores[vertice] = null;
    }

    distancias[origen] = 0;

    while (true) {
        let actual = null;
        let menorDistancia = Infinity;

        for (const vertice of Object.keys(distancias)) {
            if (
                !visitados.has(vertice) &&
                distancias[vertice] < menorDistancia
            ) {
                actual = vertice;
                menorDistancia = distancias[vertice];
            }
        }

        if (actual === null) break;

        visitados.add(actual);

        bitacora.push({
            iteracion: bitacora.length + 1,
            vertice: actual,
            tiempo: distancias[actual]
        });

        if (actual === destino) break;

        for (const vecino of grafo[actual]) {
            if (visitados.has(vecino.destino)) continue;

            const nuevoTiempo =
                distancias[actual] + vecino.peso;

            if (nuevoTiempo < distancias[vecino.destino]) {
                distancias[vecino.destino] = nuevoTiempo;
                anteriores[vecino.destino] = actual;
            }
        }
    }

    if (!Number.isFinite(distancias[destino])) {
        return {
            camino: [],
            tiempo: Infinity,
            bitacora
        };
    }

    const camino = [];
    let actual = destino;

    while (actual !== null) {
        camino.unshift(actual);
        actual = anteriores[actual];
    }

    return {
        camino,
        tiempo: distancias[destino],
        bitacora
    };
}

function formatearTiempo(segundos) {
    if (!Number.isFinite(segundos)) {
        return "Sin ruta disponible";
    }

    const horas = Math.floor(segundos / 3600);
    const minutos = Math.floor((segundos % 3600) / 60);
    const resto = segundos % 60;

    return horas > 0
        ? `${horas} h ${minutos} min ${resto} s`
        : `${minutos} min ${resto} s`;
}
