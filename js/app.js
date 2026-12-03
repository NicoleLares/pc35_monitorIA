
import { CONFIG } from "./config.js";
import { API } from "./api.js";

const $ = id => document.getElementById(id);

const state = {
    page: 1,
    cursors: [null],
    nextCursor: null,
    filters: {},
    socket: null,
    reconnectTimer: null,
    reconnectDelay: CONFIG.RECONNECT_INITIAL,
    refreshTimer: null,
    refreshVersion: 0,
    detailVersion: 0,
    eventIds: new Set(),
    closing: false,
    refreshing: false,
    refreshAgain: false,
    activeDetail: null
};

// ==================================================
// UTILIDADES
// ==================================================

function unwrap(data) {
    return data?.data ?? data;
}

function firstValue(...values) {

    return values.find(
        value => value !== undefined && value !== null
    );

}

function getArray(data, ...keys) {

    const value = unwrap(data);

    if (Array.isArray(value)) {
        return value;
    }

    for (const key of keys) {

        if (Array.isArray(value?.[key])) {
            return value[key];
        }

    }

    throw new Error("El formato de respuesta de la API no coincide.");

}

function formatNumber(value) {

    if (value === undefined || value === null || value === "") {
        return "—";
    }

    const number = Number(value);

    return Number.isFinite(number)
        ? number.toLocaleString("es-MX")
        : "—";

}

function formatDate(value) {

    if (!value) return "—";

    let normalized = String(value);

    if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(normalized)) {

        normalized = normalized.replace(" ", "T");

        if (!/(Z|[+-]\d{2}:\d{2})$/i.test(normalized)) {
            normalized += "Z";
        }

    }

    const date = new Date(normalized);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleString("es-MX");

}

function showError(message) {

    $("alertBox").textContent = message;
    $("alertBox").classList.remove("d-none");

}

function clearError() {

    $("alertBox").textContent = "";
    $("alertBox").classList.add("d-none");

}

function setConnection(status, cssClass = "") {

    $("wsStatus").textContent = status;
    $("wsDot").className = `status-dot ${cssClass}`;

}

// ==================================================
// ESTADISTICAS
// ==================================================

function renderStats(response) {

    const data = unwrap(response);
    const stats = data.stats ?? data.totales ?? data;

    $("totalConversations").textContent = formatNumber(
        firstValue(
            stats.total_conversaciones,
            stats.conversaciones,
            stats.totalConversations
        )
    );

    $("totalMessages").textContent = formatNumber(
        firstValue(
            stats.total_mensajes,
            stats.mensajes,
            stats.totalMessages
        )
    );

    $("totalQuestions").textContent = formatNumber(
        firstValue(
            stats.preguntas,
            stats.total_preguntas,
            stats.totalQuestions
        )
    );

    $("totalAnswers").textContent = formatNumber(
        firstValue(
            stats.respuestas,
            stats.total_respuestas,
            stats.totalAnswers
        )
    );

    const activity = firstValue(
        data.actividad_diaria,
        data.actividad,
        data.daily_activity,
        stats.actividad_diaria
    );

    if (Array.isArray(activity)) {

        renderBars(
            $("activityChart"),
            activity,
            item => firstValue(
                item.fecha_utc,
                item.fecha,
                item.date
            ),
            item => firstValue(
                item.mensajes,
                item.conversaciones,
                item.total
            )
        );

    } else {

        $("activityChart").textContent =
            "La API no devolvió actividad diaria.";

    }

}

// ==================================================
// GRAFICAS
// ==================================================

function renderBars(container, items, getLabel, getValue) {

    container.replaceChildren();

    if (!items.length) {

        container.textContent = "Sin registros disponibles.";
        return;

    }

    const rows = items.map(item => {

        const raw = getValue(item);

        return {
            label: getLabel(item) ?? "Sin nombre",
            value: raw == null || raw === ""
                ? NaN
                : Number(raw)
        };

    });

    const validRows = rows.filter(
        row => Number.isFinite(row.value) && row.value >= 0
    );

    if (!validRows.length) {

        container.textContent = "Formato de datos no reconocido.";
        return;

    }

    const max = Math.max(
        1,
        ...validRows.map(row => row.value)
    );

    validRows.forEach(row => {

        const wrapper = document.createElement("div");
        wrapper.className = "bar-row";

        const label = document.createElement("div");
        label.className = "bar-label";

        const name = document.createElement("span");
        name.textContent = row.label;

        const total = document.createElement("strong");
        total.textContent = formatNumber(row.value);

        label.append(name, total);

        const track = document.createElement("div");
        track.className = "bar-track";

        const bar = document.createElement("div");
        bar.className = "bar-fill";
        bar.style.width = `${row.value / max * 100}%`;

        track.appendChild(bar);
        wrapper.append(label, track);

        container.appendChild(wrapper);

    });

}

function renderTopics(response) {

    const topics = getArray(
        response,
        "temas",
        "topics",
        "items"
    );

    renderBars(
        $("topicsChart"),
        topics,
        item => firstValue(item.tema, item.nombre, item.name),
        item => firstValue(
            item.conversaciones,
            item.total_conversaciones,
            item.total
        )
    );

}

// ==================================================
// CONVERSACIONES
// ==================================================

function createCell(text) {

    const td = document.createElement("td");
    td.textContent = text ?? "—";

    return td;

}

function extractNextCursor(response) {

    const data = unwrap(response);

    return firstValue(
        data.next_cursor,
        data.nextCursor,
        data.pagination?.next_cursor,
        response.next_cursor,
        response.pagination?.next_cursor
    ) ?? null;

}

function renderConversations(response) {

    const conversations = getArray(
        response,
        "conversaciones",
        "conversations",
        "items"
    );

    const body = $("conversationsBody");

    body.replaceChildren();

    if (!conversations.length) {

        const row = document.createElement("tr");
        const td = createCell("No hay conversaciones disponibles.");

        td.colSpan = 6;
        td.className = "text-center";

        row.appendChild(td);
        body.appendChild(row);

    }

    conversations.forEach(conversation => {

        const row = document.createElement("tr");

        const id = firstValue(
            conversation.id,
            conversation.conversation_id,
            conversation.conversacion_id
        );

        row.appendChild(createCell(
            conversation.titulo ?? "Sin título"
        ));

        row.appendChild(createCell(
            firstValue(
                conversation.tema,
                conversation.nombre_tema
            )
        ));

        row.appendChild(createCell(
            formatNumber(
                firstValue(
                    conversation.mensajes,
                    conversation.total_mensajes
                )
            )
        ));

        row.appendChild(createCell(
            formatDate(conversation.creada_en)
        ));

        const stateCell = document.createElement("td");
        const badge = document.createElement("span");

        badge.className = "state-badge";

        if (conversation.estado === "activa") {
            badge.classList.add("active");
        }

        badge.textContent = conversation.estado ?? "—";

        stateCell.appendChild(badge);
        row.appendChild(stateCell);

        const actions = document.createElement("td");
        const button = document.createElement("button");

        button.className = "btn btn-primary btn-sm";
        button.textContent = "Ver mensajes";
        button.disabled = !id;

        button.addEventListener("click", () => {

            openMessages(id, conversation.titulo);

        });

        actions.appendChild(button);
        row.appendChild(actions);

        body.appendChild(row);

    });

    state.nextCursor = extractNextCursor(response);

    $("pageInfo").textContent = `Página ${state.page}`;

    $("btnPrevious").disabled = state.page === 1;

    $("btnNext").disabled = (
        state.nextCursor === null ||
        state.nextCursor === ""
    );

}

// ==================================================
// HISTORIAL DE MENSAJES
// ==================================================

async function openMessages(id, title) {

    state.activeDetail = { id, title };
    const version = ++state.detailVersion;
    const container = $("messagesContainer");
    const dialog = $("messagesDialog");

    $("dialogTitle").textContent = title ?? "Historial";

    container.textContent = "Cargando mensajes...";

    if (!dialog.open) {
        dialog.showModal();
    }

    try {

        let cursor = null;
        const visited = new Set();
        const messages = [];

        do {

            const response = await API.getMessages(id, cursor);

            if (version !== state.detailVersion) return;

            messages.push(
                ...getArray(response, "mensajes", "messages", "items")
            );

            cursor = extractNextCursor(response);

            if (cursor == null || cursor === "") break;

            const key = String(cursor);

            if (visited.has(key)) {
                throw new Error("La API repitió el cursor del historial.");
            }

            visited.add(key);

        } while (visited.size < 20);

        container.replaceChildren();

        if (!messages.length) {

            container.textContent = "No existen mensajes.";
            return;

        }

        messages.forEach(message => {

            const role = message.rol ?? message.role;

            const wrapper = document.createElement("article");

            wrapper.className = `message ${
                role === "assistant" ? "assistant" : "user"
            }`;

            const author = document.createElement("span");
            author.className = "message-role";

            author.textContent =
                role === "assistant"
                    ? "Inteligencia artificial"
                    : role === "user"
                        ? "Usuario DEMO"
                        : "Mensaje";

            const content = document.createElement("div");

            content.textContent =
                message.contenido ?? message.content ?? "";

            const date = document.createElement("span");
            date.className = "message-time";
            date.textContent = formatDate(message.creado_en);

            wrapper.append(author, content, date);

            container.appendChild(wrapper);

        });

        if (cursor != null && cursor !== "") {

            const notice = document.createElement("p");
            notice.textContent = "Se alcanzó el límite de consulta del historial.";
            container.appendChild(notice);

        }

    } catch (error) {

        if (version === state.detailVersion) {
            container.textContent = error.message;
        }

    }

}

// ==================================================
// ACTUALIZAR DASHBOARD
// ==================================================

async function refreshDashboard() {

    if (state.refreshing) { state.refreshAgain = true; return; }
    state.refreshing = true;
    const version = ++state.refreshVersion;

    clearError();

    const errors = [];

    const operations = [

        [API.getStats(), renderStats],

        [API.getTopics(), renderTopics],

        [
            API.getConversations(
                state.filters,
                state.cursors[state.page - 1]
            ),
            renderConversations
        ]

    ];

    try {

        await Promise.all(

            operations.map(async ([request, render]) => {

                try {

                    const response = await request;

                    if (version === state.refreshVersion) {
                        render(response);
                    }

                } catch (error) {

                    errors.push(error.message);

                }

            })

        );

        if (version !== state.refreshVersion) return;

        if (errors.length) {

            showError(
                [...new Set(errors)].join(" ")
            );

            $("lastUpdate").textContent =
                "Actualización incompleta. Algunos datos pueden estar desactualizados.";

        } else {

            $("lastUpdate").textContent =
                `Última actualización: ${new Date().toLocaleString("es-MX")}`;

        }

    } finally {

        if (version === state.refreshVersion) {

            state.refreshing = false;
            if (state.refreshAgain) {
                state.refreshAgain = false;
                refreshDashboard();
            }

        }

    }

}

// ==================================================
// FILTROS Y PAGINACION
// ==================================================

function resetPagination() {

    state.page = 1;
    state.cursors = [null];
    state.nextCursor = null;

    $("btnNext").disabled = true;
    $("btnPrevious").disabled = true;

}

$("filtersForm").addEventListener("submit", event => {

    event.preventDefault();

    const desde = $("dateFrom").value;
    const hasta = $("dateTo").value;

    if (desde && hasta && desde > hasta) {

        showError("La fecha inicial no puede superar la fecha final.");
        return;

    }

    state.filters = {

        tema: $("topicFilter").value,
        desde,
        hasta

    };

    resetPagination();
    refreshDashboard();

});

$("btnClear").addEventListener("click", () => {

    $("filtersForm").reset();

    state.filters = {};

    resetPagination();
    refreshDashboard();

});

$("btnNext").addEventListener("click", () => {

    if (state.nextCursor === null || state.nextCursor === "") return;

    state.cursors[state.page] = state.nextCursor;

    state.page += 1;
    state.nextCursor = null;

    $("btnNext").disabled = true;
    $("btnPrevious").disabled = true;

    refreshDashboard();

});

$("btnPrevious").addEventListener("click", () => {

    if (state.page <= 1) return;

    state.page -= 1;

    $("btnNext").disabled = true;
    $("btnPrevious").disabled = true;

    refreshDashboard();

});

// ==================================================
// EVENTOS WEBSOCKET
// ==================================================

function renderEvent(event) {

    const container = $("eventsList");

    if (!container.querySelector(".event-item")) {
        container.replaceChildren();
    }

    const item = document.createElement("div");

    item.className = "event-item";

    const type = [event.type ?? "Evento", event.reason].filter(Boolean).join(" · ");

    const time = event.timestamp
        ? formatDate(event.timestamp)
        : new Date().toLocaleString("es-MX");

    item.textContent = `${time} · ${type}`;

    container.prepend(item);

    while (container.children.length > CONFIG.MAX_EVENTS) {
        container.lastElementChild.remove();
    }

}

function scheduleRefresh() {

    clearTimeout(state.refreshTimer);

    state.refreshTimer = setTimeout(() => {

        resetPagination();
        refreshDashboard();
        if (state.activeDetail && $("messagesDialog").open) {
            openMessages(state.activeDetail.id, state.activeDetail.title);
        }

    }, 350);

}

function scheduleReconnect() {

    if (state.closing) return;

    clearTimeout(state.reconnectTimer);

    state.reconnectTimer = setTimeout(
        connectWebSocket,
        state.reconnectDelay
    );

    state.reconnectDelay = Math.min(
        state.reconnectDelay * 2,
        CONFIG.RECONNECT_MAX
    );

}

function connectWebSocket() {

    if (!CONFIG.WS_URL.startsWith("wss://")) {

        setConnection("WebSocket sin configurar");
        return;

    }

    if (
        state.socket &&
        (
            state.socket.readyState === WebSocket.OPEN ||
            state.socket.readyState === WebSocket.CONNECTING
        )
    ) {
        return;
    }

    setConnection("Conectando...", "connecting");

    let socket;

    try {

        socket = new WebSocket(CONFIG.WS_URL);

    } catch {

        setConnection("Error de conexión");
        scheduleReconnect();

        return;

    }

    state.socket = socket;

    socket.addEventListener("open", () => {

        setConnection("Conectado", "connected");

        state.reconnectDelay = CONFIG.RECONNECT_INITIAL;

        // Recuperar los datos actuales al conectar o reconectar.
        scheduleRefresh();

    });

    socket.addEventListener("message", message => {

        try {

            const event = JSON.parse(message.data);

            const validTypes = [
                "conversation.created",
                "message.created",
                "message.completed",
                "pc35.refresh"
            ];

            if (!validTypes.includes(event.type)) return;

            if (event.event_id != null) {

                const id = String(event.event_id);

                if (state.eventIds.has(id)) return;

                state.eventIds.add(id);

                if (state.eventIds.size > 500) {

                    const oldest = state.eventIds.values().next().value;

                    state.eventIds.delete(oldest);

                }

            }

            renderEvent(event);
            scheduleRefresh();

        } catch {

            console.warn("Evento WebSocket no válido.");

        }

    });

    socket.addEventListener("close", () => {

        state.socket = null;

        setConnection("Desconectado");

        scheduleReconnect();

    });

    socket.addEventListener("error", () => {

        setConnection("Error de conexión");

        socket.close();

    });

}

// ==================================================
// INICIALIZACION
// ==================================================

$("btnCloseDialog").addEventListener("click", () => {

    $("messagesDialog").close();

});

$("messagesDialog").addEventListener("close", () => {

    state.detailVersion++;
    state.activeDetail = null;

});

window.addEventListener("beforeunload", () => {

    state.closing = true;

    clearTimeout(state.reconnectTimer);
    clearTimeout(state.refreshTimer);

    if (state.socket) {
        state.socket.close();
    }

});

refreshDashboard();
connectWebSocket();
