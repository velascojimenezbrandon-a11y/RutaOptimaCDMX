
let datosMetro;
let grafoPonderado = {};
let mapaEstaciones = new Map();
let mapaVertices = new Map();
let mapaLineas = new Map();
let ordenEstacionesLinea = new Map();
let posicionesEstaciones = new Map();

async function inicializar() {
    try {
        const respuesta = await fetch("data/grafo_metro.json");

        if (!respuesta.ok) {
            throw new Error("No se pudo cargar la base de datos");
        }

        datosMetro = await respuesta.json();

        prepararDatos();
reconstruirOrdenLineas();
cargarLineas();

        await crearGrafo(datosMetro);

        document.getElementById("linea-origen").onchange = () => {
            cargarEstaciones("origen");
        };

        document.getElementById("linea-destino").onchange = () => {
            cargarEstaciones("destino");
        };

        document.getElementById("calcular").onclick = calcularRuta;
        document.getElementById("limpiar").onclick = limpiarAplicacion;

        mostrarMensaje("Red del Metro cargada correctamente.");

    } catch (error) {
        console.error(error);
        mostrarMensaje("Error al cargar la aplicación: " + error.message);
    }
}

function prepararDatos() {
    mapaVertices.clear();
    mapaEstaciones.clear();
    mapaLineas.clear();

    grafoPonderado = {};

    for (const vertice of datosMetro.vertices) {
        mapaVertices.set(vertice.id, vertice);

        if (!mapaEstaciones.has(vertice.estacion)) {
            mapaEstaciones.set(vertice.estacion, []);
        }

        mapaEstaciones.get(vertice.estacion).push(vertice.id);

        if (!mapaLineas.has(vertice.linea)) {
            mapaLineas.set(vertice.linea, []);
        }

        mapaLineas.get(vertice.linea).push(vertice);
    }

    for (const estaciones of mapaLineas.values()) {
        estaciones.sort((a, b) =>
            a.id.localeCompare(b.id, "es", { numeric: true })
        );
    }

    for (const [origen, vecinos] of Object.entries(datosMetro.adyacencia)) {
        grafoPonderado[origen] = vecinos.map(vecino => ({
            destino: vecino.destino,
            peso: Number(vecino.tiempo_seg),
            tipo: vecino.tipo
        }));
    }
}

function cargarLineas() {
    const selectorOrigen = document.getElementById("linea-origen");
    const selectorDestino = document.getElementById("linea-destino");

    selectorOrigen.replaceChildren(
        new Option("Seleccionar línea", "")
    );

    selectorDestino.replaceChildren(
        new Option("Seleccionar línea", "")
    );

    for (const linea of ORDEN_LINEAS) {
        if (!mapaLineas.has(linea)) continue;

        const nombre = "Línea " + nombreLinea(linea);

        selectorOrigen.add(new Option(nombre, linea));
        selectorDestino.add(new Option(nombre, linea));
    }

    cargarEstaciones("origen");
    cargarEstaciones("destino");
}

function cargarEstaciones(tipo) {
    const selectorLinea = document.getElementById("linea-" + tipo);
    const selectorEstacion = document.getElementById(tipo);
    const indicador = document.getElementById("color-" + tipo);

    const linea = selectorLinea.value;

    selectorEstacion.replaceChildren();

    if (!linea) {
        selectorEstacion.add(
            new Option("Selecciona primero una línea", "")
        );

        selectorEstacion.disabled = true;

        indicador.textContent = "—";
        indicador.style.background = "#94a3b8";
        indicador.style.color = "white";

        return;
    }

    indicador.textContent = nombreLinea(linea);
    indicador.style.background = COLORES_LINEAS[linea];

    indicador.style.color = ["04", "05"].includes(linea)
        ? "#17232e"
        : "#ffffff";

    selectorEstacion.add(
        new Option("Seleccionar estación", "")
    );

    const estaciones = mapaLineas.get(linea) || [];

    for (const estacion of estaciones) {
        selectorEstacion.add(
            new Option(estacion.estacion, estacion.id)
        );
    }

    selectorEstacion.disabled = false;
}

function buscarMejorRuta(origen, destino, grafo = grafoPonderado) {
    return dijkstra(grafo, origen, destino);
}

function calcularRuta() {
    const origen = document.getElementById("origen").value;
    const destino = document.getElementById("destino").value;

    if (!origen || !destino) {
        mostrarMensaje("Selecciona las líneas y estaciones de origen y destino.");
        return;
    }

    if (origen === destino) {
        mostrarMensaje("Selecciona dos vértices diferentes.");
        return;
    }

    const rutas = yen(grafoPonderado, origen, destino, 3);
    const resultado = rutas[0];

    if (!resultado || !Number.isFinite(resultado.tiempo)) {
        restablecerResultados();
        mostrarMensaje("No existe una ruta disponible.");
        return;
    }

    mostrarResultados(resultado);
    mostrarBitacora(resultado.bitacora, resultado.nodoDesvio);
    resaltarRuta(resultado.camino);

    mostrarAlternativas(rutas);

    mostrarMensaje("Ruta óptima calculada correctamente.");
}

function obtenerArista(origen, destino) {
    return grafoPonderado[origen].find(
        vecino => vecino.destino === destino
    );
}

function obtenerEstadisticas(camino) {
    let estaciones = 0;
    let transbordos = 0;
    let tiempoRecorrido = 0;
    let tiempoTransbordo = 0;

    for (let i = 0; i < camino.length - 1; i++) {
        const arista = obtenerArista(camino[i], camino[i + 1]);

        if (arista.tipo === "TRANSBORDO") {
            transbordos++;
            tiempoTransbordo += arista.peso;
        } else {
            estaciones++;
            tiempoRecorrido += arista.peso;
        }
    }

    return {
        estaciones,
        transbordos,
        tiempoRecorrido,
        tiempoTransbordo
    };
}

function mostrarResultados(resultado) {
    const estadisticas = obtenerEstadisticas(resultado.camino);

    document.getElementById("tiempo-total").textContent =
        formatearTiempo(resultado.tiempo);

    document.getElementById("total-estaciones").textContent =
        estadisticas.estaciones;

    document.getElementById("total-transbordos").textContent =
        estadisticas.transbordos;

    mostrarRutaDetallada(resultado.camino);
    mostrarInstrucciones(resultado.camino);
}

function mostrarRutaDetallada(camino) {
    const contenedor = document.getElementById("ruta-detallada");

    contenedor.innerHTML = "";

    let acumulado = 0;

    camino.forEach((id, i) => {
        const vertice = mapaVertices.get(id);

        if (i > 0) {
            const arista = obtenerArista(camino[i - 1], id);

            acumulado += arista.peso;

            if (arista.tipo === "TRANSBORDO") {
                const anterior = mapaVertices.get(camino[i - 1]);
                const aviso = document.createElement("div");

                aviso.className = "transbordo";

                aviso.innerHTML = `
                    <strong>Transbordo en ${vertice.estacion}</strong><br>
                    Línea ${nombreLinea(anterior.linea)}
                    → Línea ${nombreLinea(vertice.linea)}<br>
                    Tiempo: ${formatearTiempo(arista.peso)}
                `;

                contenedor.appendChild(aviso);
            }
        }

        const paso = document.createElement("div");

        paso.className = "paso-ruta";

        let descripcion = "Estación intermedia";

        if (i === 0) {
            descripcion = "Origen";
        }

        if (i === camino.length - 1) {
            descripcion = "Destino";
        }

        paso.innerHTML = `
            <span class="insignia-linea"
                style="background:${COLORES_LINEAS[vertice.linea]}">
                ${nombreLinea(vertice.linea)}
            </span>

            <div>
                <strong>${vertice.estacion}</strong><br>
                <small>${descripcion}</small><br>
                <small>
                    Tiempo acumulado: ${formatearTiempo(acumulado)}
                </small>
            </div>
        `;

        contenedor.appendChild(paso);
    });

    contenedor.scrollTop = 0;
}

function mostrarAlternativas(rutas) {
    const contenedor = document.getElementById("rutas-alternativas");

    contenedor.innerHTML = "";

    rutas.forEach((ruta, i) => {
        const estadisticas = obtenerEstadisticas(ruta.camino);

        const lineas = [...new Set(
            ruta.camino.map(id => mapaVertices.get(id).linea)
        )];

        const diferencia = ruta.tiempo - rutas[0].tiempo;

        const tarjeta = document.createElement("div");

        tarjeta.className = i === 0
            ? "ruta-alternativa ruta-optima"
            : "ruta-alternativa";

        tarjeta.innerHTML = `
            <h3>
                ${i === 0 ? "Ruta óptima" : `Alternativa ${i}`}
            </h3>

            <p>
                <strong>Tiempo total:</strong>
                ${formatearTiempo(ruta.tiempo)}
            </p>

            <p>
                <strong>Tiempo en tren:</strong>
                ${formatearTiempo(estadisticas.tiempoRecorrido)}
            </p>

            <p>
                <strong>Tiempo de transbordos:</strong>
                ${formatearTiempo(estadisticas.tiempoTransbordo)}
            </p>

            <p>
                <strong>Estaciones recorridas:</strong>
                ${estadisticas.estaciones}
            </p>

            <p>
                <strong>Transbordos:</strong>
                ${estadisticas.transbordos}
            </p>

            <p>
                <strong>Líneas utilizadas:</strong>
                ${lineas.map(linea => `
                    <span class="insignia-linea"
                        style="background:${COLORES_LINEAS[linea]}">
                        ${nombreLinea(linea)}
                    </span>
                `).join(" ")}
            </p>

            ${i > 0 ? `
                <p>
                    <strong>Diferencia respecto a la óptima:</strong>
                    +${formatearTiempo(diferencia)}
                </p>
            ` : ""}
        `;

        const boton = document.createElement("button");

        boton.textContent = "Visualizar recorrido";
        boton.style.marginTop = "12px";
        boton.style.background = "#17232e";
        boton.style.color = "white";

        boton.onclick = () => {
            mostrarResultados(ruta);
            mostrarBitacora(ruta.bitacora, ruta.nodoDesvio);
            resaltarRuta(ruta.camino);

            mostrarMensaje(
                i === 0
                    ? "Visualizando ruta óptima."
                    : `Visualizando alternativa ${i}.`
            );
        };

        tarjeta.appendChild(boton);
        contenedor.appendChild(tarjeta);
    });

    if (rutas.length === 1) {
        const aviso = document.createElement("p");

        aviso.textContent = "No se encontraron rutas alternativas.";

        contenedor.appendChild(aviso);
    }
}

function mostrarBitacora(bitacora, nodoDesvio) {
    const tabla = document.getElementById("bitacora");

    tabla.innerHTML = "";

    if (nodoDesvio !== undefined) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 5;
        const vertice = mapaVertices.get(nodoDesvio);
        celda.textContent = "Yen: ejecución de Dijkstra desde el nodo de desvío " +
            vertice.estacion + " (Línea " + nombreLinea(vertice.linea) +
            "). Los tiempos se cuentan desde ese nodo, no desde el origen del viaje.";
        fila.appendChild(celda);
        tabla.appendChild(fila);
    }

    (bitacora || []).forEach(registro => {
        const vertice = mapaVertices.get(registro.vertice);
        const fila = document.createElement("tr");

        fila.innerHTML = `
            <td>${registro.iteracion}</td>
            <td>${registro.vertice}</td>
            <td>${vertice.estacion}</td>
            <td>${nombreLinea(vertice.linea)}</td>
            <td>${formatearTiempo(registro.tiempo)}</td>
        `;

        tabla.appendChild(fila);
    });
}

function mostrarMensaje(texto) {
    document.getElementById("mensaje").textContent = texto;
}

function restablecerResultados() {
    document.getElementById("tiempo-total").textContent = "--";
    document.getElementById("total-estaciones").textContent = "--";
    document.getElementById("total-transbordos").textContent = "--";

    document.getElementById("ruta-detallada").textContent =
        "Selecciona las estaciones para comenzar.";

    document.getElementById("rutas-alternativas").textContent =
        "No hay rutas calculadas.";

    document.getElementById("bitacora").innerHTML = "";

    document.getElementById(
    "instrucciones-viaje"
).innerHTML = `
    <p class="instrucciones-vacias">
        Calcula una ruta para consultar las
        instrucciones de tu recorrido.
    </p>
`;

document.querySelector(
    ".detalle-recorrido"
).open = false;

    limpiarGrafo();
}

function limpiarAplicacion() {
    document.getElementById("linea-origen").value = "";
    document.getElementById("linea-destino").value = "";

    cargarEstaciones("origen");
    cargarEstaciones("destino");

    restablecerResultados();
    mostrarMensaje("");
}

document.addEventListener("DOMContentLoaded", inicializar);


function reconstruirOrdenLineas() {
    ordenEstacionesLinea.clear();
    posicionesEstaciones.clear();

    for (const [linea, estaciones] of mapaLineas) {
        const ids = new Set(
            estaciones.map(v => v.id)
        );

        const vecinos = new Map();

        for (const vertice of estaciones) {
            const conexiones = (
                grafoPonderado[vertice.id] || []
            ).filter(arista =>
                arista.tipo !== "TRANSBORDO" &&
                ids.has(arista.destino)
            );

            vecinos.set(
                vertice.id,
                conexiones.map(a => a.destino)
            );
        }

        const terminales = estaciones.filter(v =>
            vecinos.get(v.id).length === 1
        );

        if (
            terminales.length !== 2 ||
            estaciones.some(v =>
                vecinos.get(v.id).length > 2
            )
        ) {
            console.warn(
                `No se pudo ordenar la línea ${linea}`
            );

            continue;
        }

        const orden = [];
        const visitados = new Set();

        let actual = terminales[0].id;

        while (actual !== undefined) {
            orden.push(actual);
            visitados.add(actual);

            actual = vecinos.get(actual).find(id =>
                !visitados.has(id)
            );
        }

        if (orden.length !== estaciones.length) {
            console.warn(
                `La línea ${linea} está desconectada`
            );

            continue;
        }

        ordenEstacionesLinea.set(linea, orden);

        orden.forEach((id, indice) => {
            posicionesEstaciones.set(id, indice);
        });
    }
}


function obtenerDireccion(origen, siguiente) {
    const verticeOrigen = mapaVertices.get(origen);
    const verticeSiguiente = mapaVertices.get(siguiente);

    if (!verticeOrigen || !verticeSiguiente) {
        return "Dirección no disponible";
    }

    const linea = verticeOrigen.linea;

    if (linea !== verticeSiguiente.linea) {
        return "Dirección no disponible";
    }

    const orden = ordenEstacionesLinea.get(linea);

    if (!orden || orden.length === 0) {
        return "Dirección no disponible";
    }

    const posicionOrigen =
        posicionesEstaciones.get(origen);

    const posicionSiguiente =
        posicionesEstaciones.get(siguiente);

    if (
        posicionOrigen === undefined ||
        posicionSiguiente === undefined ||
        Math.abs(posicionSiguiente - posicionOrigen) !== 1
    ) {
        return "Dirección no disponible";
    }

    const terminal =
        posicionSiguiente > posicionOrigen
            ? orden[orden.length - 1]
            : orden[0];

    return mapaVertices.get(terminal).estacion;
}


function construirInstrucciones(camino) {
    const instrucciones = [];

    let segmento = null;

    for (let i = 0; i < camino.length - 1; i++) {
        const origen = camino[i];
        const destino = camino[i + 1];

        const a = mapaVertices.get(origen);
        const b = mapaVertices.get(destino);

        const arista = obtenerArista(origen, destino);

        if (arista.tipo === "TRANSBORDO") {
            if (segmento) {
                instrucciones.push(segmento);
                segmento = null;
            }

            instrucciones.push({
                tipo: "TRANSBORDO",
                estacion: a.estacion,
                estacionDestino: b.estacion,
                lineaOrigen: a.linea,
                lineaDestino: b.linea,
                tiempo: arista.peso
            });

            continue;
        }

        const direccion = obtenerDireccion(
            origen,
            destino
        );

        if (
            segmento &&
            (
                segmento.linea !== a.linea ||
                segmento.direccion !== direccion
            )
        ) {
            instrucciones.push(segmento);
            segmento = null;
        }

        if (!segmento) {
            segmento = {
                tipo: "TREN",
                linea: a.linea,
                origen: a.estacion,
                destino: b.estacion,
                direccion: direccion,
                tramos: 0,
                tiempo: 0
            };
        }

        segmento.destino = b.estacion;
        segmento.tramos++;
        segmento.tiempo += arista.peso;
    }

    if (segmento) {
        instrucciones.push(segmento);
    }

    return instrucciones;
}


function mostrarInstrucciones(camino) {
    const contenedor = document.getElementById(
        "instrucciones-viaje"
    );

    contenedor.innerHTML = "";

    if (!camino || camino.length === 0) {
        contenedor.innerHTML = `
            <p class="instrucciones-vacias">
                No hay instrucciones disponibles.
            </p>
        `;

        return;
    }

    const instrucciones =
        construirInstrucciones(camino);

    for (const instruccion of instrucciones) {
        const tarjeta = document.createElement("div");

        if (instruccion.tipo === "TREN") {
            tarjeta.className = "instruccion-tren";

            tarjeta.style.setProperty(
                "--color-linea",
                COLORES_LINEAS[instruccion.linea]
            );

            tarjeta.innerHTML = `
                <div class="instruccion-linea">
                    ${nombreLinea(instruccion.linea)}
                </div>

                <div class="instruccion-contenido">

                    <h4>
                        Abordar en ${instruccion.origen}
                    </h4>

                    <p>
                        Dirección:
                        <span class="instruccion-direccion">
                            ${instruccion.direccion}
                        </span>
                    </p>

                    <p>
                        Descender en
                        <strong>
                            ${instruccion.destino}
                        </strong>
                    </p>

                    <div class="instruccion-datos">

                        <span>
                            ${instruccion.tramos}
                            ${instruccion.tramos === 1
                                ? "tramo"
                                : "tramos"}
                        </span>

                        <span>
                            ${formatearTiempo(instruccion.tiempo)}
                        </span>

                    </div>

                </div>
            `;
        }

        if (instruccion.tipo === "TRANSBORDO") {
            tarjeta.className = "instruccion-transbordo";

            tarjeta.innerHTML = `
                <div class="icono-transbordo">
                    ⇄
                </div>

                <div class="instruccion-contenido">

                    <h4>
                        Transbordo en ${instruccion.estacion}
                    </h4>

                    <div class="lineas-transbordo">

                        <span class="insignia-linea"
                            style="background:${
                                COLORES_LINEAS[
                                    instruccion.lineaOrigen
                                ]
                            }">

                            ${nombreLinea(
                                instruccion.lineaOrigen
                            )}

                        </span>

                        <strong>→</strong>

                        <span class="insignia-linea"
                            style="background:${
                                COLORES_LINEAS[
                                    instruccion.lineaDestino
                                ]
                            }">

                            ${nombreLinea(
                                instruccion.lineaDestino
                            )}

                        </span>

                    </div>

                    <p>
                        Cambiar a la Línea
                        ${nombreLinea(
                            instruccion.lineaDestino
                        )}
                    </p>

                    ${
                        instruccion.estacion !==
                        instruccion.estacionDestino
                            ? `<p>Continuar hacia
                                ${instruccion.estacionDestino}
                               </p>`
                            : ""
                    }

                    <p>
                        Tiempo de transbordo:
                        <strong>
                            ${formatearTiempo(instruccion.tiempo)}
                        </strong>
                    </p>

                </div>
            `;
        }

        contenedor.appendChild(tarjeta);
    }

    const destino = mapaVertices.get(
        camino[camino.length - 1]
    );

    const llegada = document.createElement("div");

    llegada.className = "instruccion-llegada";

    llegada.innerHTML = `
        <div class="icono-llegada">
            ✓
        </div>

        <div>
            <h4>
                Llegada a ${destino.estacion}
            </h4>

            <p>
                Línea ${nombreLinea(destino.linea)}
                · Fin del recorrido
            </p>
        </div>
    `;

    contenedor.appendChild(llegada);
}
