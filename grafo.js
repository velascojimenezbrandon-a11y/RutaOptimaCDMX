
const COLORES_LINEAS = {
    "01": "#E85D9E",
    "02": "#007AC1",
    "03": "#A3A437",
    "04": "#73C5C1",
    "05": "#F4CE14",
    "06": "#DA291C",
    "07": "#F58220",
    "08": "#009B58",
    "09": "#70432B",
    "12": "#B5A05A",
    "A": "#963B97",
    "B": "#829A8C"
};

const ORDEN_LINEAS = [
    "01", "02", "03", "04",
    "05", "06", "07", "08",
    "09", "12", "A", "B"
];

let svgMetro;
let zoomMetro;
let nodosMetro;
let aristasMetro;
let etiquetasMetro;
let mapaNodosMetro;
let grupoMarcadores;
let grupoTransbordos;
let conexionesMetro = [];
let verticesCorrespondencia = new Set();
let rutaActual = new Set();
let escalaActual = 1;
let mapaNodosVisuales = new Map();
let nodosVisuales = [];
let anillosCorrespondencia;

function nombreLinea(linea) {
    return linea.replace(/^0/, "");
}

function claveArista(a, b) {
    return [a, b].sort().join("|");
}

async function crearGrafo(datos) {
    const respuesta = await fetch(
        "data/coordenadas_metro.json"
    );

    if (!respuesta.ok) {
        throw new Error("No se pudieron cargar las coordenadas");
    }

    const coordenadas = await respuesta.json();

    const vertices = datos.vertices.map(v => {
        const posicion = coordenadas[v.id];

        if (!posicion) {
            throw new Error(
                `Faltan coordenadas de ${v.id}`
            );
        }

        return {
            ...v,
            x: posicion.x,
            y: posicion.y
        };
    });

    mapaNodosMetro = new Map(
        vertices.map(v => [v.id, v])
    );

    conexionesMetro = [];
    verticesCorrespondencia.clear();
    rutaActual.clear();
    escalaActual = 1;

    const registradas = new Set();

    for (const [origen, vecinos] of Object.entries(datos.adyacencia)) {
        for (const vecino of vecinos) {
            const clave = claveArista(
                origen,
                vecino.destino
            );

            if (registradas.has(clave)) continue;

            registradas.add(clave);

            conexionesMetro.push({
                origen,
                destino: vecino.destino,
                peso: Number(vecino.tiempo_seg),
                tipo: vecino.tipo
            });

            if (vecino.tipo === "TRANSBORDO") {
                verticesCorrespondencia.add(origen);
                verticesCorrespondencia.add(vecino.destino);
            }
        }
    }

    const gruposVisuales = crearDatosEtiquetas(vertices);

mapaNodosVisuales.clear();

nodosVisuales = gruposVisuales.map(grupo => {
    const nodo = {
        id: grupo.ids[0],
        ids: grupo.ids,
        estacion: grupo.estacion,
        x: grupo.x,
        y: grupo.y,
        linea: mapaNodosMetro.get(grupo.ids[0]).linea,
        transbordo: grupo.transbordo
    };

    for (const id of grupo.ids) {
        mapaNodosVisuales.set(id, nodo);
    }

    return nodo;
});

for (const vertice of vertices) {
    const visual = mapaNodosVisuales.get(vertice.id);

    vertice.x = visual.x;
    vertice.y = visual.y;
}

    const contenedor = d3.select("#grafo");

    contenedor.selectAll("*").remove();

    svgMetro = contenedor
        .append("svg")
        .attr("viewBox", "0 0 1500 1120")
        .attr("preserveAspectRatio", "xMidYMid meet");

    const grupo = svgMetro.append("g");

    zoomMetro = d3.zoom()
        .scaleExtent([0.5, 15])
        .on("zoom", evento => {
            grupo.attr("transform", evento.transform);

            const nuevaEscala = evento.transform.k;

            if (Math.abs(nuevaEscala - escalaActual) > 0.15) {
                escalaActual = nuevaEscala;
                distribuirEtiquetas();
            }
        })
        .on("end", evento => {
            escalaActual = evento.transform.k;
            distribuirEtiquetas();
        });

    aristasMetro = grupo
        .append("g")
        .selectAll("line")
        .data(conexionesMetro)
        .join("line")
        .attr("x1", d => mapaNodosMetro.get(d.origen).x)
        .attr("y1", d => mapaNodosMetro.get(d.origen).y)
        .attr("x2", d => mapaNodosMetro.get(d.destino).x)
        .attr("y2", d => mapaNodosMetro.get(d.destino).y)
        .attr("stroke", colorArista)
        .attr("stroke-width", d =>
            d.tipo === "TRANSBORDO" ? 3 : 5
        )
        .attr("stroke-linecap", "round")
        .attr("stroke-dasharray", d =>
            d.tipo === "TRANSBORDO" ? "3,2" : null
        );

    aristasMetro.append("title").text(d => {
        const a = mapaNodosMetro.get(d.origen);
        const b = mapaNodosMetro.get(d.destino);

        return `${a.estacion} (L${nombreLinea(a.linea)})
${b.estacion} (L${nombreLinea(b.linea)})
${d.tipo}: ${formatearTiempo(d.peso)}`;
    });

    
nodosMetro = grupo
    .append("g")
    .selectAll("circle")
    .data(nodosVisuales)
    .join("circle")
    .attr("cx", d => d.x)
    .attr("cy", d => d.y)
    .attr("r", d => d.transbordo ? 9 : 5)
    .attr("fill", "#ffffff")
    .attr("stroke", d =>
        d.transbordo
            ? "#334155"
            : COLORES_LINEAS[d.linea]
    )
    .attr("stroke-width", 2.5);

nodosMetro.append("title").text(d => {
    const lineas = [...new Set(
        d.ids.map(id =>
            nombreLinea(mapaNodosMetro.get(id).linea)
        )
    )];

    return `${d.estacion}
Líneas: ${lineas.join(", ")}
Vértices: ${d.ids.join(", ")}`;
});

anillosCorrespondencia = grupo
    .append("g")
    .selectAll("circle")
    .data(nodosVisuales.filter(d => d.transbordo))
    .join("circle")
    .attr("cx", d => d.x)
    .attr("cy", d => d.y)
    .attr("r", 4)
    .attr("fill", "none")
    .attr("stroke", "#334155")
    .attr("stroke-width", 1.5)
    .attr("pointer-events", "none");

    const etiquetas = crearDatosEtiquetas(vertices);

    etiquetasMetro = grupo
        .append("g")
        .selectAll("text")
        .data(etiquetas)
        .join("text")
        .attr("class", "etiqueta-estacion")
        .attr("font-size", d =>
            d.transbordo ? 12 : 10
        )
        .attr("font-weight", d =>
            d.transbordo ? "bold" : "normal"
        )
        .attr("fill", "#1e293b")
        .text(d => d.estacion);

    grupoMarcadores = grupo.append("g")
        .attr("pointer-events", "none");

    grupoTransbordos = grupo.append("g")
        .attr("pointer-events", "none");

    svgMetro.call(zoomMetro);

    distribuirEtiquetas();

    document.getElementById("zoom-in").onclick = () => {
        svgMetro.transition()
            .duration(250)
            .call(zoomMetro.scaleBy, 1.3);
    };

    document.getElementById("zoom-out").onclick = () => {
        svgMetro.transition()
            .duration(250)
            .call(zoomMetro.scaleBy, 1 / 1.3);
    };

    document.getElementById("centrar").onclick = () => {
        svgMetro.transition()
            .duration(350)
            .call(zoomMetro.transform, d3.zoomIdentity);
    };

    crearLeyenda();
}

function radioNodo(d) {
    return verticesCorrespondencia.has(d.id) ? 7 : 5;
}

function bordeNodo(d) {
    return verticesCorrespondencia.has(d.id)
        ? "#334155"
        : COLORES_LINEAS[d.linea];
}

function colorArista(arista) {
    if (arista.tipo === "TRANSBORDO") {
        return "#475569";
    }

    return COLORES_LINEAS[
        mapaNodosMetro.get(arista.origen).linea
    ];
}

function crearDatosEtiquetas(vertices) {
    const etiquetas = [];
    const visitados = new Set();

    const vecinosTransbordo = new Map(
        vertices.map(v => [v.id, []])
    );

    for (const arista of conexionesMetro) {
        if (arista.tipo !== "TRANSBORDO") continue;

        vecinosTransbordo.get(arista.origen)
            .push(arista.destino);

        vecinosTransbordo.get(arista.destino)
            .push(arista.origen);
    }

    for (const vertice of vertices) {
        if (visitados.has(vertice.id)) continue;

        const grupo = [];
        const pendientes = [vertice.id];

        visitados.add(vertice.id);

        while (pendientes.length > 0) {
            const id = pendientes.pop();
            const nodo = mapaNodosMetro.get(id);

            grupo.push(nodo);

            for (const vecino of vecinosTransbordo.get(id)) {
                const siguiente = mapaNodosMetro.get(vecino);

                if (
                    !visitados.has(vecino) &&
                    siguiente.estacion === vertice.estacion
                ) {
                    visitados.add(vecino);
                    pendientes.push(vecino);
                }
            }
        }

        etiquetas.push({
            estacion: vertice.estacion,
            ids: grupo.map(n => n.id),
            x: d3.mean(grupo, n => n.x),
            y: d3.mean(grupo, n => n.y),
            transbordo: grupo.some(n =>
                verticesCorrespondencia.has(n.id)
            )
        });
    }

    return etiquetas;
}

function distribuirEtiquetas() {
    if (!etiquetasMetro) return;

    const ocupadas = [];

    const elementos = etiquetasMetro.nodes();

    elementos.sort((a, b) => {
        const da = a.__data__;
        const db = b.__data__;

        const prioridad = d =>
            (d.ids.some(id => rutaActual.has(id)) ? 10 : 0)
            + (d.transbordo ? 5 : 0);

        return prioridad(db) - prioridad(da);
    });

    for (const elemento of elementos) {
        const d = elemento.__data__;
        const etiqueta = d3.select(elemento);

        const activa = d.ids.some(id =>
            rutaActual.has(id)
        );

        const factor = Math.max(
            1,
            Math.sqrt(escalaActual)
        );

        const tamano = (
            activa ? 12 : d.transbordo ? 12 : 10
        ) / factor;

        etiqueta
            .attr("visibility", "visible")
            .attr("font-size", tamano)
            .attr("font-weight",
                activa || d.transbordo
                    ? "bold"
                    : "normal"
            );

        const posiciones = [
            { dx: 10, dy: -10, anchor: "start" },
            { dx: 10, dy: 17, anchor: "start" },
            { dx: -10, dy: -10, anchor: "end" },
            { dx: -10, dy: 17, anchor: "end" },
            { dx: 0, dy: -16, anchor: "middle" },
            { dx: 0, dy: 23, anchor: "middle" },
            { dx: 15, dy: 4, anchor: "start" },
            { dx: -15, dy: 4, anchor: "end" },
            { dx: 0, dy: -30, anchor: "middle" },
            { dx: 0, dy: 36, anchor: "middle" }
        ];

        let encontrada = false;

        for (const posicion of posiciones) {
            etiqueta
                .attr("x", d.x + posicion.dx)
                .attr("y", d.y + posicion.dy)
                .attr("text-anchor", posicion.anchor);

            const caja = elemento.getBBox();

            const rectangulo = {
                x: caja.x - 2,
                y: caja.y - 2,
                width: caja.width + 4,
                height: caja.height + 4
            };

            const colision = ocupadas.some(otra =>
                rectangulosColisionan(rectangulo, otra)
            );

            if (!colision) {
                ocupadas.push(rectangulo);
                encontrada = true;
                break;
            }
        }

        if (!encontrada) {
            if (activa) {
                etiqueta
                    .attr("x", d.x + 10)
                    .attr("y", d.y - 10)
                    .attr("text-anchor", "start");

                const caja = elemento.getBBox();

                ocupadas.push({
                    x: caja.x,
                    y: caja.y,
                    width: caja.width,
                    height: caja.height
                });
            } else {
                etiqueta.attr("visibility", "hidden");
            }
        }
    }
}

function rectangulosColisionan(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

function crearLeyenda() {
    const leyenda = document.getElementById("leyenda");

    leyenda.innerHTML = "";

    for (const linea of ORDEN_LINEAS) {
        const elemento = document.createElement("div");

        elemento.className = "leyenda-item";

        elemento.innerHTML = `
            <span class="color-linea"
                style="background:${COLORES_LINEAS[linea]}">
            </span>
            Línea ${nombreLinea(linea)}
        `;

        leyenda.appendChild(elemento);
    }

    const simbolos = [
        {
            texto: "Correspondencia",
            estilo: `
                width:14px;
                height:14px;
                border:3px solid #334155;
                border-radius:50%;
                background:white;
            `
        },
        {
            texto: "Transbordo",
            estilo: `
                width:24px;
                border-top:3px dashed #475569;
            `
        },
        {
            texto: "Origen",
            estilo: `
                width:14px;
                height:14px;
                border-radius:50%;
                background:#15803d;
            `
        },
        {
            texto: "Destino",
            estilo: `
                width:14px;
                height:14px;
                border-radius:50%;
                background:#dc2626;
            `
        }
    ];

    for (const simbolo of simbolos) {
        const elemento = document.createElement("div");

        elemento.className = "leyenda-item";

        elemento.innerHTML = `
            <span style="${simbolo.estilo}"></span>
            ${simbolo.texto}
        `;

        leyenda.appendChild(elemento);
    }
}

function resaltarRuta(camino) {
    if (!nodosMetro || !aristasMetro) return;

    if (!camino || camino.length === 0) {
        limpiarGrafo();
        return;
    }

    rutaActual = new Set(camino);

    const aristasRuta = new Set();

    for (let i = 0; i < camino.length - 1; i++) {
        aristasRuta.add(
            claveArista(camino[i], camino[i + 1])
        );
    }

    function perteneceRuta(d) {
        return aristasRuta.has(
            claveArista(d.origen, d.destino)
        );
    }

    aristasMetro
        .attr("opacity", d =>
            perteneceRuta(d) ? 1 : 0.10
        )
        .attr("stroke-width", d =>
            perteneceRuta(d) ? 7 : 3
        )
        .attr("stroke", colorArista);

    aristasMetro.filter(perteneceRuta).raise();

    nodosMetro

nodosMetro
    .attr("opacity", d =>
        d.ids.some(id => rutaActual.has(id))
            ? 1
            : 0.15
    )
    .attr("r", d =>
        d.transbordo ? 9 : 5
    )
    .attr("fill", d => {
        const activo = d.ids.some(id =>
            rutaActual.has(id)
        );

        if (!activo || d.transbordo) {
            return "#ffffff";
        }

        return COLORES_LINEAS[d.linea];
    })
    .attr("stroke", d =>
        d.transbordo
            ? "#334155"
            : COLORES_LINEAS[d.linea]
    );

anillosCorrespondencia
    .attr("opacity", d =>
        d.ids.some(id => rutaActual.has(id))
            ? 1
            : 0.15
    );

    etiquetasMetro
        .attr("opacity", d =>
            d.ids.some(id => rutaActual.has(id))
                ? 1
                : 0.12
        );

    mostrarMarcadores(camino);
    mostrarTransbordosMapa(camino);
    distribuirEtiquetas();
    encuadrarRuta(camino);
}

function mostrarMarcadores(camino) {
    grupoMarcadores.selectAll("*").remove();

    const extremos = [
        {
            nodo: mapaNodosMetro.get(camino[0]),
            texto: "ORIGEN",
            color: "#15803d",
            clase: "marcador-origen"
        },
        {
            nodo: mapaNodosMetro.get(
                camino[camino.length - 1]
            ),
            texto: "DESTINO",
            color: "#dc2626",
            clase: "marcador-destino"
        }
    ];

    for (const extremo of extremos) {
        const { nodo, texto, color, clase } = extremo;

        const marcador = grupoMarcadores
            .append("g")
            .attr(
                "transform",
                `translate(${nodo.x},${nodo.y})`
            );

        marcador.append("circle")
            .attr("r", 14)
            .attr("fill", color)
            .attr("opacity", 0.20);

        marcador.append("circle")
            .attr("class", clase)
            .attr("r", 9);

        marcador.append("text")
            .attr("x", 0)
            .attr("y", texto === "ORIGEN" ? -22 : 30)
            .attr("text-anchor", "middle")
            .attr("font-size", 11)
            .attr("font-weight", "bold")
            .attr("fill", color)
            .attr("stroke", "#ffffff")
            .attr("stroke-width", 4)
            .attr("paint-order", "stroke")
            .text(texto);
    }
}

function mostrarTransbordosMapa(camino) {
    grupoTransbordos.selectAll("*").remove();

    let contador = 0;

    for (let i = 0; i < camino.length - 1; i++) {
        const origen = camino[i];
        const destino = camino[i + 1];

        const arista = conexionesMetro.find(d =>
            claveArista(d.origen, d.destino) ===
            claveArista(origen, destino)
        );

        if (!arista || arista.tipo !== "TRANSBORDO") {
            continue;
        }

        const a = mapaNodosMetro.get(origen);
        const b = mapaNodosMetro.get(destino);

        const x = (a.x + b.x) / 2;
        const y = (a.y + b.y) / 2;

        const desplazamiento =
            contador % 2 === 0 ? -55 : 55;

        const etiqueta = grupoTransbordos
            .append("g")
            .attr(
                "transform",
                `translate(${x},${y + desplazamiento})`
            );

        etiqueta.append("line")
            .attr("x1", 0)
            .attr("y1", 0)
            .attr("x2", 0)
            .attr("y2", -desplazamiento)
            .attr("stroke", "#475569")
            .attr("stroke-width", 1.5)
            .attr("stroke-dasharray", "4,3");

        const contenido = etiqueta.append("g");

        const texto = contenido.append("text")
            .attr("text-anchor", "middle")
            .attr("font-size", 11)
            .attr("fill", "#ffffff");

        texto.append("tspan")
            .attr("x", 0)
            .attr("y", -8)
            .attr("font-weight", "bold")
            .text(a.estacion);

        texto.append("tspan")
            .attr("x", 0)
            .attr("dy", 15)
            .text(
                `L${nombreLinea(a.linea)} → ` +
                `L${nombreLinea(b.linea)}`
            );

        texto.append("tspan")
            .attr("x", 0)
            .attr("dy", 15)
            .text(formatearTiempo(arista.peso));

        const caja = texto.node().getBBox();

        contenido.insert("rect", "text")
            .attr("x", caja.x - 10)
            .attr("y", caja.y - 8)
            .attr("width", caja.width + 20)
            .attr("height", caja.height + 16)
            .attr("rx", 7)
            .attr("fill", "#17232e")
            .attr("stroke", "#ffffff")
            .attr("stroke-width", 1.5);

        contador++;
    }
}

function limpiarGrafo() {
    if (!nodosMetro || !aristasMetro) return;

    rutaActual.clear();

    aristasMetro
        .attr("opacity", 1)
        .attr("stroke-width", d =>
            d.tipo === "TRANSBORDO" ? 3 : 5
        )
        .attr("stroke", colorArista);

nodosMetro
    .attr("opacity", 1)
    .attr("r", d => d.transbordo ? 9 : 5)
    .attr("fill", "#ffffff")
    .attr("stroke", d =>
        d.transbordo
            ? "#334155"
            : COLORES_LINEAS[d.linea]
    );

anillosCorrespondencia.attr("opacity", 1);

    etiquetasMetro
        .attr("opacity", 1)
        .attr("font-weight", d =>
            d.transbordo ? "bold" : "normal"
        );

    grupoMarcadores.selectAll("*").remove();
    grupoTransbordos.selectAll("*").remove();

    distribuirEtiquetas();
    svgMetro.transition()
    .duration(450)
    .call(zoomMetro.transform, d3.zoomIdentity);
}

function encuadrarRuta(camino) {
    if (!camino || camino.length === 0) return;

    const puntos = camino.map(id =>
        mapaNodosVisuales.get(id)
    );

    const minX = d3.min(puntos, d => d.x);
    const maxX = d3.max(puntos, d => d.x);

    const minY = d3.min(puntos, d => d.y);
    const maxY = d3.max(puntos, d => d.y);

    const ancho = 1500;
    const alto = 1120;
    const margen = 180;

    const anchoRuta = Math.max(maxX - minX, 1);
    const altoRuta = Math.max(maxY - minY, 1);

    const escala = Math.min(
        (ancho - margen * 2) / anchoRuta,
        (alto - margen * 2) / altoRuta,
        4
    );

    const centroX = (minX + maxX) / 2;
    const centroY = (minY + maxY) / 2;

    const transformacion = d3.zoomIdentity
        .translate(ancho / 2, alto / 2)
        .scale(escala)
        .translate(-centroX, -centroY);

    svgMetro
        .transition()
        .duration(650)
        .call(zoomMetro.transform, transformacion);
}
