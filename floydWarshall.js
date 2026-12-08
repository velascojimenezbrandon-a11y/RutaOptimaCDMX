
function floydWarshall(datos) {
    const vertices = datos.vertices;
    const n = vertices.length;

    const indices = new Map(
        vertices.map((v, i) => [v.id, i])
    );

    const distancias = Array.from(
        { length: n },
        (_, i) => Array.from(
            { length: n },
            (_, j) => i === j ? 0 : Infinity
        )
    );

    for (const [origen, vecinos] of
        Object.entries(datos.adyacencia)) {

        const i = indices.get(origen);

        for (const arista of vecinos) {
            const j = indices.get(arista.destino);

            distancias[i][j] = Math.min(
                distancias[i][j],
                Number(arista.tiempo_seg)
            );
        }
    }

    for (let k = 0; k < n; k++) {
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {

                const nuevoCosto =
                    distancias[i][k] +
                    distancias[k][j];

                if (nuevoCosto < distancias[i][j]) {
                    distancias[i][j] = nuevoCosto;
                }
            }
        }
    }

    return {
        vertices,
        indices,
        distancias
    };
}
