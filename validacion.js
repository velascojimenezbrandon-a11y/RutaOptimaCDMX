
async function validarEstructuraGrafo() {
    const respuesta = await fetch(
        "data/grafo_metro.json"
    );

    if (!respuesta.ok) {
        throw new Error("No se pudo cargar el grafo");
    }

    const datos = await respuesta.json();

    const vertices = datos.vertices;
    const adyacencia = datos.adyacencia;

    const errores = [];
    const ids = new Set(vertices.map(v => v.id));
    const mapa = new Map(vertices.map(v => [v.id, v]));

    const pesosLineas = {
        "01": 105,
        "02": 120,
        "03": 90,
        "04": 120,
        "05": 120,
        "06": 140,
        "07": 180,
        "08": 150,
        "09": 180,
        "12": 150,
        "A": 210,
        "B": 120
    };

    const aristas = new Set();
    const transbordos = new Set();

    if (ids.size !== vertices.length) {
        errores.push("Existen vértices duplicados");
    }

    for (const id of ids) {
        if (!Array.isArray(adyacencia[id])) {
            errores.push(`Falta adyacencia de ${id}`);
        }
    }

    for (const [origen, vecinos] of Object.entries(adyacencia)) {
        if (!ids.has(origen)) {
            errores.push(`Origen inexistente: ${origen}`);
            continue;
        }

        const destinos = new Set();

        for (const arista of vecinos) {
            const destino = arista.destino;
            const peso = Number(arista.tiempo_seg);

            if (!ids.has(destino)) {
                errores.push(`Destino inexistente: ${destino}`);
                continue;
            }

            if (origen === destino) {
                errores.push(`Lazo detectado: ${origen}`);
            }

            if (destinos.has(destino)) {
                errores.push(`Arista duplicada: ${origen} - ${destino}`);
            }

            destinos.add(destino);

            if (!Number.isFinite(peso) || peso <= 0) {
                errores.push(`Peso inválido: ${origen} - ${destino}`);
            }

            const inversa = (adyacencia[destino] || []).find(a =>
                a.destino === origen &&
                Number(a.tiempo_seg) === peso &&
                a.tipo === arista.tipo
            );

            if (!inversa) {
                errores.push(`Arista no simétrica: ${origen} - ${destino}`);
            }

            const clave = [origen, destino].sort().join("|");

            aristas.add(clave);

            const a = mapa.get(origen);
            const b = mapa.get(destino);

            if (arista.tipo === "TRANSBORDO") {
                transbordos.add(clave);

                if (a.linea === b.linea) {
                    errores.push(`Transbordo dentro de la misma línea: ${clave}`);
                }
            } else {
                if (a.linea !== b.linea) {
                    errores.push(`Conexión entre líneas sin transbordo: ${clave}`);
                }

                if (peso !== pesosLineas[a.linea]) {
                    errores.push(`Peso incorrecto de línea: ${clave}`);
                }
            }
        }
    }

    const visitados = new Set();
    const pendientes = vertices.length
        ? [vertices[0].id]
        : [];

    while (pendientes.length > 0) {
        const actual = pendientes.pop();

        if (visitados.has(actual)) continue;

        visitados.add(actual);

        for (const arista of adyacencia[actual] || []) {
            if (
                ids.has(arista.destino) &&
                !visitados.has(arista.destino)
            ) {
                pendientes.push(arista.destino);
            }
        }
    }

    const conexo =
        vertices.length > 0 &&
        visitados.size === ids.size;

    if (!conexo) {
        errores.push("El grafo no es conexo");
    }

    const lineas = new Set(vertices.map(v => v.linea));

    const resultado = {
        vertices: vertices.length,
        aristas: aristas.size,
        transbordos: transbordos.size,
        tramos: aristas.size - transbordos.size,
        lineas: lineas.size,
        verticesAlcanzables: visitados.size,
        conexo: conexo,
        errores: errores.length
    };

    console.group("VALIDACIÓN ESTRUCTURAL DEL GRAFO");

    console.table(resultado);

    if (errores.length === 0) {
        console.log("VALIDACIÓN ESTRUCTURAL EXITOSA");
    } else {
        console.table(errores);
    }

    console.groupEnd();

    return {
        resultado,
        errores
    };
}

async function validarLineasMetro() {
    const respuesta = await fetch(
        "data/grafo_metro.json"
    );

    if (!respuesta.ok) {
        throw new Error("No se pudo cargar el grafo");
    }

    const datos = await respuesta.json();

    const grupos = new Map();
    const resultados = [];
    const errores = [];

    for (const vertice of datos.vertices) {
        if (!grupos.has(vertice.linea)) {
            grupos.set(vertice.linea, []);
        }

        grupos.get(vertice.linea).push(vertice);
    }

    for (const [linea, vertices] of grupos) {
        const ids = new Set(
            vertices.map(v => v.id)
        );

        const vecinos = new Map();
        const aristas = new Set();

        for (const vertice of vertices) {
            const conexiones = (
                datos.adyacencia[vertice.id] || []
            ).filter(a =>
                a.tipo !== "TRANSBORDO" &&
                ids.has(a.destino)
            );

            vecinos.set(
                vertice.id,
                conexiones.map(a => a.destino)
            );

            for (const arista of conexiones) {
                aristas.add(
                    [vertice.id, arista.destino]
                        .sort()
                        .join("|")
                );
            }
        }

        const terminales = vertices.filter(v =>
            vecinos.get(v.id).length === 1
        );

        const intermedios = vertices.filter(v =>
            vecinos.get(v.id).length === 2
        );

        const visitados = new Set();
        const pendientes = [vertices[0].id];

        while (pendientes.length > 0) {
            const actual = pendientes.pop();

            if (visitados.has(actual)) continue;

            visitados.add(actual);

            for (const vecino of vecinos.get(actual)) {
                if (!visitados.has(vecino)) {
                    pendientes.push(vecino);
                }
            }
        }

        const conexo =
            visitados.size === vertices.length;

        const grafoCamino =
            vertices.length >= 2 &&
            conexo &&
            aristas.size === vertices.length - 1 &&
            terminales.length === 2 &&
            intermedios.length === vertices.length - 2;

        resultados.push({
            linea: linea,
            vertices: vertices.length,
            aristas: aristas.size,
            grado1: terminales.length,
            grado2: intermedios.length,
            terminal1: terminales[0]?.estacion || "Error",
            terminal2: terminales[1]?.estacion || "Error",
            conexo: conexo,
            grafoCamino: grafoCamino
        });

        if (!grafoCamino) {
            errores.push(
                `La línea ${linea} no es un grafo camino`
            );
        }
    }

    console.group("VALIDACIÓN DE LAS LÍNEAS DEL METRO");

    console.table(resultados);

    console.log(
        "Líneas correctas:",
        resultados.filter(r => r.grafoCamino).length,
        "/",
        resultados.length
    );

    if (errores.length === 0) {
        console.log("VALIDACIÓN DE LÍNEAS EXITOSA");
    } else {
        console.table(errores);
    }

    console.groupEnd();

    return { resultados, errores };
}

async function validarTransbordos() {
    const respuesta = await fetch(
        "data/grafo_metro.json"
    );

    if (!respuesta.ok) {
        throw new Error("No se pudo cargar el grafo");
    }

    const datos = await respuesta.json();

    const referencia = [
        ["Tacubaya", "01", "07", 5],
        ["Tacubaya", "01", "09", 7],
        ["Tacubaya", "07", "09", 5],
        ["Balderas", "01", "03", 4],
        ["Salto del Agua", "01", "08", 4],
        ["Pino Suárez", "01", "02", 5],
        ["Candelaria", "01", "04", 5],
        ["San Lázaro", "01", "B", 10],
        ["Pantitlán", "01", "05", 5],
        ["Pantitlán", "01", "09", 15],
        ["Pantitlán", "01", "A", 13],
        ["Pantitlán", "05", "09", 15],
        ["Pantitlán", "05", "A", 12],
        ["Pantitlán", "09", "A", 2],
        ["Tacuba", "02", "07", 7],
        ["Hidalgo", "02", "03", 1],
        ["Bellas Artes", "02", "08", 3],
        ["Chabacano", "02", "08", 10],
        ["Chabacano", "02", "09", 10],
        ["Chabacano", "08", "09", 7],
        ["Ermita", "02", "12", 10],
        ["Deportivo 18 de Marzo", "03", "06", 2],
        ["La Raza", "03", "05", 15],
        ["Guerrero", "03", "B", 3],
        ["Centro Médico", "03", "09", 5],
        ["Zapata", "03", "12", 6],
        ["Martín Carrera", "04", "06", 15],
        ["Consulado", "04", "05", 12],
        ["Morelos", "04", "B", 7],
        ["Jamaica", "04", "09", 8],
        ["Santa Anita", "04", "08", 5],
        ["Oceanía", "05", "B", 1],
        ["Instituto del Petróleo", "05", "06", 10],
        ["El Rosario", "06", "07", 1],
        ["Mixcoac", "07", "12", 5],
        ["Garibaldi/Lagunilla", "08", "B", 3],
        ["Atlalilco", "08", "12", 20]
    ];

    function normalizar(nombre) {
        return nombre
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim()
            .replace(/\s+/g, " ");
    }

    function clave(estacion, linea1, linea2) {
        return [
            normalizar(estacion),
            ...[linea1, linea2].sort()
        ].join("|");
    }

    const esperados = new Map();

    for (const [estacion, l1, l2, minutos] of referencia) {
        esperados.set(
            clave(estacion, l1, l2),
            minutos * 60
        );
    }

    const vertices = new Map(
        datos.vertices.map(v => [v.id, v])
    );

    const revisados = new Set();
    const encontrados = new Set();
    const resultados = [];
    const errores = [];

    for (const [origen, vecinos] of
        Object.entries(datos.adyacencia)) {

        for (const arista of vecinos) {
            if (arista.tipo !== "TRANSBORDO") {
                continue;
            }

            const destino = arista.destino;

            const idArista = [origen, destino]
                .sort()
                .join("|");

            if (revisados.has(idArista)) {
                continue;
            }

            revisados.add(idArista);

            const a = vertices.get(origen);
            const b = vertices.get(destino);

            if (!a || !b) {
                errores.push(
                    `Vértice inexistente: ${idArista}`
                );

                continue;
            }

            const identificador = clave(
                a.estacion,
                a.linea,
                b.linea
            );

            const esperado =
                esperados.get(identificador);

            const real = Number(arista.tiempo_seg);

            const mismaEstacion =
                normalizar(a.estacion) ===
                normalizar(b.estacion);

            const duplicado =
                encontrados.has(identificador);

            const correcto =
                mismaEstacion &&
                !duplicado &&
                esperado !== undefined &&
                real === esperado;

            encontrados.add(identificador);

            resultados.push({
                estacion: a.estacion,
                linea1: a.linea,
                linea2: b.linea,
                esperado_seg: esperado ?? "No registrado",
                real_seg: real,
                correcto: correcto
            });

            if (!correcto) {
                errores.push(
                    `Transbordo incorrecto: ${identificador}`
                );
            }
        }
    }

    for (const identificador of esperados.keys()) {
        if (!encontrados.has(identificador)) {
            errores.push(
                `Transbordo faltante: ${identificador}`
            );
        }
    }

    const resumen = {
        esperados: referencia.length,
        encontrados: revisados.size,
        correctos: resultados.filter(
            r => r.correcto
        ).length,
        errores: errores.length
    };

    console.group("VALIDACIÓN DE TRANSBORDOS");

    console.table(resultados);
    console.table(resumen);

    if (errores.length === 0) {
        console.log(
            "VALIDACIÓN DE TRANSBORDOS EXITOSA"
        );
    } else {
        console.table(errores);
    }

    console.groupEnd();

    return { resumen, resultados, errores };
}

async function validarMatrices() {
    const [respuestaGrafo, respuestaA, respuestaW] =
        await Promise.all([
            fetch("data/grafo_metro.json"),
            fetch("data/matriz_adyacencia.csv"),
            fetch("data/matriz_ponderada.csv")
        ]);

    if (
        !respuestaGrafo.ok ||
        !respuestaA.ok ||
        !respuestaW.ok
    ) {
        throw new Error(
            "No se pudieron cargar los archivos"
        );
    }

    const datos = await respuestaGrafo.json();

    const textoA = await respuestaA.text();
    const textoW = await respuestaW.text();

    const ids = datos.vertices.map(v => v.id);
    const n = ids.length;

    const errores = [];

    function leerMatriz(texto, nombre) {
        const limpio = texto
            .replace(/^\uFEFF/, "")
            .trim();

        const separador =
            limpio.split(/\r?\n/)[0].includes(";")
                ? ";"
                : ",";

        const filas = limpio
            .split(/\r?\n/)
            .map(fila =>
                fila.split(separador).map(celda =>
                    celda.trim().replace(/^"|"$/g, "")
                )
            );

        const columnas = filas[0].slice(1);
        const etiquetas = filas.slice(1).map(f => f[0]);

        if (
            columnas.length !== n ||
            etiquetas.length !== n ||
            filas.slice(1).some(f => f.length !== n + 1)
        ) {
            throw new Error(
                `${nombre}: dimensiones incorrectas`
            );
        }

        if (
            new Set(columnas).size !== n ||
            new Set(etiquetas).size !== n ||
            ids.some(id =>
                !columnas.includes(id) ||
                !etiquetas.includes(id)
            )
        ) {
            throw new Error(
                `${nombre}: identificadores incorrectos`
            );
        }

        const matriz = new Map();

        for (let i = 1; i < filas.length; i++) {
            const fila = new Map();

            for (let j = 1; j < filas[i].length; j++) {
                const celda = filas[i][j];

                const valor =
    nombre === "Ponderada" && celda === "INF"
        ? Infinity
        : celda === ""
            ? NaN
            : Number(celda);

                fila.set(columnas[j - 1], valor);
            }

            matriz.set(filas[i][0], fila);
        }

        return matriz;
    }

    const A = leerMatriz(textoA, "Adyacencia");
    const W = leerMatriz(textoW, "Ponderada");

    const conexiones = new Map();

    for (const id of ids) {
        conexiones.set(
            id,
            new Map(
                (datos.adyacencia[id] || []).map(a => [
                    a.destino,
                    Number(a.tiempo_seg)
                ])
            )
        );
    }

    let simetriaA = true;
    let simetriaW = true;
    let diagonalA = true;
    let diagonalW = true;
    let binariaA = true;
    let pesosValidos = true;
    let coincidenciaA = true;
    let coincidenciaW = true;

    let unos = 0;
    let pesosPositivos = 0;

    for (const i of ids) {
        for (const j of ids) {
            const a = A.get(i).get(j);
            const w = W.get(i).get(j);

            const existe =
                conexiones.get(i).has(j);

            const esperadoA = existe ? 1 : 0;

            const esperadoW = i === j
    ? 0
    : existe
        ? conexiones.get(i).get(j)
        : Infinity;

            if (a !== A.get(j).get(i)) {
                simetriaA = false;
            }

            if (w !== W.get(j).get(i)) {
                simetriaW = false;
            }

            if (i === j && a !== 0) {
                diagonalA = false;
            }

            if (i === j && w !== 0) {
                diagonalW = false;
            }

            if (a !== 0 && a !== 1) {
                binariaA = false;
            }

            if (
    (i === j && w !== 0) ||
    (i !== j && existe &&
        (!Number.isFinite(w) || w <= 0)) ||
    (i !== j && !existe && w !== Infinity)
) {
    pesosValidos = false;
}

            if (a === 1) unos++;

            if (Number.isFinite(w) && w > 0) {
    pesosPositivos++;
}

            if (a !== esperadoA) {
                coincidenciaA = false;

                errores.push({
                    matriz: "Adyacencia",
                    origen: i,
                    destino: j,
                    esperado: esperadoA,
                    encontrado: a
                });
            }

            if (w !== esperadoW) {
                coincidenciaW = false;

                errores.push({
                    matriz: "Ponderada",
                    origen: i,
                    destino: j,
                    esperado: esperadoW,
                    encontrado: w
                });
            }
        }
    }

    const resumen = {
        filas: n,
        columnas: n,
        entradasPorMatriz: n * n,
        entradasRevisadas: 2 * n * n,
        simetriaAdyacencia: simetriaA,
        simetriaPonderada: simetriaW,
        diagonalAdyacencia: diagonalA,
        diagonalPonderada: diagonalW,
        matrizBinaria: binariaA,
        pesosValidos: pesosValidos,
        unosAdyacencia: unos,
        pesosPositivos: pesosPositivos,
        aristas: unos / 2,
        coincidenciaAdyacencia: coincidenciaA,
        coincidenciaPonderada: coincidenciaW,
        errores: errores.length
    };

    const correcto =
        simetriaA &&
        simetriaW &&
        diagonalA &&
        diagonalW &&
        binariaA &&
        pesosValidos &&
        coincidenciaA &&
        coincidenciaW;

    console.group("VALIDACIÓN DE MATRICES");

    console.table(resumen);

    if (correcto) {
        console.log(
            "VALIDACIÓN DE MATRICES EXITOSA"
        );
    } else {
        console.error(
            "SE DETECTARON INCONSISTENCIAS"
        );

        console.table(errores.slice(0, 50));
    }

    console.groupEnd();

    return { resumen, errores, correcto };
}

async function probarFloydWarshall() {
    const respuesta = await fetch(
        "data/grafo_metro.json"
    );

    if (!respuesta.ok) {
        throw new Error("No se pudo cargar el grafo");
    }

    const datos = await respuesta.json();

    const inicio = performance.now();

    const resultado = floydWarshall(datos);

    const fin = performance.now();

    const { vertices, distancias } = resultado;
    const n = vertices.length;

    let simetrica = true;
    let diagonalCero = true;
    let distanciasFinitas = 0;
    let distanciasInvalidas = 0;
    let distanciaMaxima = 0;

    for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
            const d = distancias[i][j];

            if (d !== distancias[j][i]) {
                simetrica = false;
            }

            if (i === j && d !== 0) {
                diagonalCero = false;
            }

            if (Number.isFinite(d)) {
                distanciasFinitas++;

                distanciaMaxima = Math.max(
                    distanciaMaxima, d
                );
            }

            if (
                !Number.isFinite(d) ||
                d < 0 ||
                (i !== j && d === 0)
            ) {
                distanciasInvalidas++;
            }
        }
    }

    const resumen = {
        vertices: n,
        distanciasCalculadas: n * n,
        iteracionesInternas: n ** 3,
        distanciasFinitas,
        distanciasInvalidas,
        simetrica,
        diagonalCero,
        distanciaMaxima_seg: distanciaMaxima,
        tiempoEjecucion_ms: Number(
            (fin - inicio).toFixed(3)
        )
    };

    const correcto =
        simetrica &&
        diagonalCero &&
        distanciasInvalidas === 0;

    console.group("PRUEBA DE FLOYD-WARSHALL");

    console.table(resumen);

    if (correcto) {
        console.log("PRUEBA DE FLOYD-WARSHALL EXITOSA");
    } else {
        console.error("SE DETECTARON INCONSISTENCIAS");
    }

    console.groupEnd();

    return { resumen, correcto, resultado };
}

async function compararAlgoritmos() {
    const respuesta = await fetch(
        "data/grafo_metro.json"
    );

    if (!respuesta.ok) {
        throw new Error("No se pudo cargar el grafo");
    }

    const datos = await respuesta.json();

    const vertices = datos.vertices;
    const n = vertices.length;

    const grafo = {};

    for (const vertice of vertices) {
        grafo[vertice.id] = (
            datos.adyacencia[vertice.id] || []
        ).map(a => ({
            destino: a.destino,
            peso: Number(a.tiempo_seg),
            tipo: a.tipo
        }));
    }

    const inicioFloyd = performance.now();

    const floyd = floydWarshall(datos);

    const finFloyd = performance.now();

    let comparaciones = 0;
    let coincidencias = 0;
    let caminosValidos = 0;
    let diferenciaMaxima = 0;

    const errores = [];

    let diametro = 0;
    let extremosDiametro = [];

    const inicioDijkstra = performance.now();

    for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {

            const origen = vertices[i].id;
            const destino = vertices[j].id;

            const resultado = dijkstra(
                grafo,
                origen,
                destino
            );

            const tiempoDijkstra = resultado?.tiempo;

            const tiempoFloyd =
                floyd.distancias[i][j];

            comparaciones++;

            if (tiempoDijkstra === tiempoFloyd) {
                coincidencias++;
            } else {
                errores.push({
                    tipo: "Distancia incorrecta",
                    origen,
                    destino,
                    dijkstra: tiempoDijkstra,
                    floydWarshall: tiempoFloyd
                });
            }

            const diferencia = Math.abs(
                tiempoDijkstra - tiempoFloyd
            );

            diferenciaMaxima = Math.max(
                diferenciaMaxima,
                Number.isFinite(diferencia)
                    ? diferencia
                    : Infinity
            );

            const camino = resultado?.camino;

            let caminoValido =
                Array.isArray(camino) &&
                camino.length > 0 &&
                camino[0] === origen &&
                camino[camino.length - 1] === destino &&
                new Set(camino).size === camino.length;

            let costoCamino = 0;

            if (caminoValido) {
                for (let k = 0; k < camino.length - 1; k++) {

                    const arista = grafo[camino[k]]
                        ?.find(a =>
                            a.destino === camino[k + 1]
                        );

                    if (!arista) {
                        caminoValido = false;
                        break;
                    }

                    costoCamino += arista.peso;
                }
            }

            if (
                caminoValido &&
                costoCamino === tiempoDijkstra
            ) {
                caminosValidos++;
            } else {
                errores.push({
                    tipo: "Camino incorrecto",
                    origen,
                    destino,
                    costoCamino,
                    tiempoDijkstra
                });
            }

            if (tiempoFloyd > diametro) {
                diametro = tiempoFloyd;
                extremosDiametro = [];
            }

            if (tiempoFloyd === diametro && i < j) {
                extremosDiametro.push({
                    origen: vertices[i].estacion,
                    lineaOrigen: vertices[i].linea,
                    destino: vertices[j].estacion,
                    lineaDestino: vertices[j].linea,
                    tiempo_seg: tiempoFloyd
                });
            }
        }
    }

    const finDijkstra = performance.now();

    const resumen = {
        vertices: n,
        comparaciones,
        coincidencias,
        caminosValidos,
        porcentajeCoincidencia:
            (100 * coincidencias / comparaciones)
                .toFixed(2) + "%",
        diferenciaMaxima_seg: diferenciaMaxima,
        diametro_seg: diametro,
        diametro_formateado: formatearTiempo(diametro),
        tiempoFloyd_ms: Number(
            (finFloyd - inicioFloyd).toFixed(3)
        ),
        tiempoPruebasDijkstra_ms: Number(
            (finDijkstra - inicioDijkstra).toFixed(3)
        ),
        errores: errores.length
    };

    const correcto =
        comparaciones === n * n &&
        coincidencias === comparaciones &&
        caminosValidos === comparaciones &&
        errores.length === 0;

    console.group("COMPARACIÓN DE ALGORITMOS");

    console.table(resumen);

    console.log("EXTREMOS DEL DIÁMETRO DEL GRAFO");

    console.table(extremosDiametro);

    if (correcto) {
        console.log(
            "VALIDACIÓN DE ALGORITMOS EXITOSA"
        );
    } else {
        console.error(
            "SE DETECTARON INCONSISTENCIAS"
        );

        console.table(errores.slice(0, 50));
    }

    console.groupEnd();

    return {
        resumen,
        extremosDiametro,
        errores,
        correcto
    };
}
async function validarYen(K = 3) {
    const respuesta = await fetch(
        "data/grafo_metro.json"
    );

    if (!respuesta.ok) {
        throw new Error("No se pudo cargar el grafo");
    }

    const datos = await respuesta.json();

    const grafo = Object.fromEntries(
        datos.vertices.map(v => [
            v.id,
            (datos.adyacencia[v.id] || []).map(a => ({
                destino: a.destino,
                peso: Number(a.tiempo_seg),
                tipo: a.tipo
            }))
        ])
    );

    const floyd = floydWarshall(datos);

    const casos = [
        ["Universidad", "03", "Ciudad Azteca", "B"],
        ["Ciudad Azteca", "B", "Tláhuac", "12"],
        ["Tláhuac", "12", "La Paz", "A"],
        ["Pantitlán", "01", "Observatorio", "01"],
        ["Indios Verdes", "03", "Universidad", "03"],
        ["El Rosario", "07", "Mixcoac", "12"],
        ["Politécnico", "05", "Tasqueña", "02"]
    ];

    const resultados = [];
    const errores = [];

    let rutasRevisadas = 0;
    let rutasValidas = 0;

    function normalizar(texto) {
        return texto.normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim();
    }

    function buscar(estacion, linea) {
        return datos.vertices.find(v =>
            normalizar(v.estacion) ===
            normalizar(estacion) &&
            v.linea === linea
        );
    }

    const inicio = performance.now();

    for (const [e1, l1, e2, l2] of casos) {
        const a = buscar(e1, l1);
        const b = buscar(e2, l2);

        if (!a || !b) {
            errores.push({
                origen: e1,
                destino: e2,
                error: "Estación no encontrada"
            });

            continue;
        }

        const rutas = yen(grafo, a.id, b.id, K);

        const minimo = floyd.distancias[
            floyd.indices.get(a.id)
        ][
            floyd.indices.get(b.id)
        ];

        const claves = new Set();

        if (
            rutas.length === 0 ||
            rutas.length > K ||
            rutas[0]?.tiempo !== minimo
        ) {
            errores.push({
                origen: e1,
                destino: e2,
                error: "Resultado óptimo incorrecto"
            });
        }

        rutas.forEach((ruta, i) => {
            rutasRevisadas++;

            const camino = ruta.camino;

            const id = JSON.stringify(camino);

            let correcto =
                camino[0] === a.id &&
                camino[camino.length - 1] === b.id &&
                new Set(camino).size === camino.length &&
                !claves.has(id) &&
                Number.isFinite(ruta.tiempo) &&
                ruta.tiempo >= minimo &&
                (i === 0 ||
                    ruta.tiempo >= rutas[i - 1].tiempo);

            claves.add(id);

            let suma = 0;

            for (let j = 0; j < camino.length - 1; j++) {
                const arista = grafo[camino[j]]?.find(
                    x => x.destino === camino[j + 1]
                );

                if (!arista) {
                    correcto = false;
                    break;
                }

                suma += arista.peso;
            }

            correcto = correcto && suma === ruta.tiempo;

            if (correcto) {
                rutasValidas++;
            } else {
                errores.push({
                    origen: e1,
                    destino: e2,
                    ruta: i,
                    error: "Camino o costo incorrecto"
                });
            }

            resultados.push({
                origen: e1,
                destino: e2,
                ruta: i === 0
                    ? "Óptima"
                    : `Alternativa ${i}`,
                vertices: camino.length,
                tiempo: formatearTiempo(ruta.tiempo),
                correcto
            });
        });
    }

    const fin = performance.now();

    const resumen = {
        casosDePrueba: casos.length,
        K,
        rutasRevisadas,
        rutasValidas,
        errores: errores.length,
        tiempoEjecucion_ms: Number(
            (fin - inicio).toFixed(3)
        )
    };

    console.group("VALIDACIÓN DEL ALGORITMO DE YEN");

    console.table(resultados);
    console.table(resumen);

    if (errores.length === 0) {
        console.log("VALIDACIÓN DE YEN EXITOSA");
    } else {
        console.table(errores);
    }

    console.groupEnd();

    return { resumen, resultados, errores };
}