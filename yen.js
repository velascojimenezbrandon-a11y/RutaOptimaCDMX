
function yen(grafo, origen, destino, K = 3) {
    if (!Number.isInteger(K) || K <= 0) {
        return [];
    }

    const aceptados = [];
    const candidatos = new Map();

    function clave(camino) {
        return JSON.stringify(camino);
    }

    function costo(camino) {
        let total = 0;

        for (let i = 0; i < camino.length - 1; i++) {
            const arista = grafo[camino[i]].find(
                a => a.destino === camino[i + 1]
            );

            if (!arista) return Infinity;

            total += arista.peso;
        }

        return total;
    }

    const primero = dijkstra(
        grafo, origen, destino
    );

    if (
        !primero ||
        !Number.isFinite(primero.tiempo) ||
        !primero.camino?.length
    ) {
        return [];
    }

    aceptados.push(primero);

    for (let k = 1; k < K; k++) {
        const anterior = aceptados[k - 1].camino;

        for (let i = 0; i < anterior.length - 1; i++) {
            const nodoDesvio = anterior[i];

            const raiz = anterior.slice(0, i + 1);

            const copia = Object.fromEntries(
                Object.entries(grafo).map(
                    ([id, vecinos]) => [
                        id,
                        vecinos.map(a => ({ ...a }))
                    ]
                )
            );

            for (const ruta of aceptados) {
                const camino = ruta.camino;

                const mismaRaiz =
                    camino.length > i + 1 &&
                    raiz.every(
                        (v, j) => v === camino[j]
                    );

                if (mismaRaiz) {
                    copia[camino[i]] =
                        copia[camino[i]].filter(
                            a => a.destino !== camino[i + 1]
                        );
                }
            }

            const bloqueados = new Set(
                raiz.slice(0, -1)
            );

            for (const id of Object.keys(copia)) {
                copia[id] = bloqueados.has(id)
                    ? []
                    : copia[id].filter(
                        a => !bloqueados.has(a.destino)
                    );
            }

            const desvio = dijkstra(
                copia,
                nodoDesvio,
                destino
            );

            if (
                !desvio ||
                !Number.isFinite(desvio.tiempo) ||
                !desvio.camino?.length
            ) {
                continue;
            }

            const caminoCompleto = [
                ...raiz.slice(0, -1),
                ...desvio.camino
            ];

            if (
                new Set(caminoCompleto).size !==
                caminoCompleto.length
            ) {
                continue;
            }

            const id = clave(caminoCompleto);

            const tiempo = costo(caminoCompleto);

            const repetido = aceptados.some(
                r => clave(r.camino) === id
            );

            if (
                !repetido &&
                !candidatos.has(id) &&
                Number.isFinite(tiempo)
            ) {
                candidatos.set(id, {
                    camino: caminoCompleto,
                    tiempo,
                    nodoDesvio,
                    bitacora: desvio.bitacora
                });
            }
        }

        if (candidatos.size === 0) {
            break;
        }

        const mejor = [...candidatos.values()]
            .sort((a, b) => a.tiempo - b.tiempo)[0];

        aceptados.push(mejor);

        candidatos.delete(clave(mejor.camino));
    }

    return aceptados;
}
