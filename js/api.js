import { CONFIG } from "./config.js";
const WEBHOOK_URL = CONFIG.API_URL;

async function post(datos, timeout) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(WEBHOOK_URL, {
            method: "POST",
            headers: { "Accept": "application/json", "Content-Type": "application/json" },
            body: JSON.stringify(datos),
            signal: controller.signal
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result || result.ok === false) {
            throw new Error(result?.error || result?.mensaje || result?.message ||
                `Respuesta inválida de n8n (HTTP ${response.status}).`);
        }
        return result;
    } catch (error) {
        if (controller.signal.aborted) throw new Error("Tiempo de espera agotado. Consulta el estado antes de repetir el envío.");
        if (error instanceof TypeError) throw new Error("No se pudo conectar con n8n. Revisa la red y CORS.");
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

async function listMessages(id, offset = 0) {
    const result = await post({
        accion: "obtener_mensajes", conversation_id: id, limit: 50, offset
    }, CONFIG.REQUEST_TIMEOUT);
    if (!Array.isArray(result.messages)) throw new Error("Historial inválido.");
    const total = Number(result.total ?? result.messages.length);
    const next = offset + result.messages.length;
    if (total > next && (!result.messages.length || Number(result.offset ?? 0) !== offset)) {
        throw new Error("El servidor no permite recuperar todas las páginas del historial.");
    }
    if (offset && Number(result.offset ?? 0) !== offset) {
        throw new Error("El servidor no aplicó el desplazamiento solicitado.");
    }
    return { messages: result.messages, next_cursor: next < total ? next : null };
}

async function completeHistory(id) {
    let offset = 0;
    const messages = [];
    const seen = new Set();
    for (let page = 0; page < 20; page++) {
        const data = await listMessages(id, offset);
        for (const m of data.messages) {
            if (m.id == null || seen.has(m.id)) throw new Error("Historial repetido o sin identificador.");
            seen.add(m.id);
            messages.push(m);
        }
        if (data.next_cursor == null) return messages;
        offset = data.next_cursor;
    }
    throw new Error("Historial superior al límite de consulta del Monitor.");
}

// Una sola lectura compartida por las tres secciones del dashboard.
let pendingSnapshot = null;
function snapshot() {
    if (!pendingSnapshot) {
        pendingSnapshot = loadSnapshot().finally(() => { pendingSnapshot = null; });
    }
    return pendingSnapshot;
}

async function loadSnapshot() {
    const result = await post({ accion: "listar_conversaciones" }, CONFIG.REQUEST_TIMEOUT);
    if (!Array.isArray(result.conversations)) throw new Error("Lista de conversaciones inválida.");
    const conversations = result.conversations.map(c => ({ ...c }));
    const topics = new Map();
    const days = new Map();
    let totalMessages = 0, questions = 0, answers = 0;
    let index = 0;
    async function worker() {
        while (index < conversations.length) {
            const c = conversations[index++];
            const messages = await completeHistory(c.id);
            c.total_mensajes = messages.length;
            totalMessages += messages.length;
            const topic = c.tema || "Sin tema";
            topics.set(topic, (topics.get(topic) || 0) + 1);
            for (const m of messages) {
                if (m.rol === "user") questions++;
                if (m.rol === "assistant") answers++;
                const raw = String(m.creado_en || "").replace(" ", "T");
                const date = new Date(/(?:Z|[+-]\\d{2}:\\d{2})$/i.test(raw) ? raw : raw + "Z");
                if (!Number.isNaN(date.getTime())) {
                    const day = date.toISOString().slice(0, 10);
                    days.set(day, (days.get(day) || 0) + 1);
                }
            }
        }
    }
    await Promise.all(Array.from({ length: Math.min(4, conversations.length) }, worker));
    return {
        conversations,
        stats: {
            total_conversaciones: conversations.length, total_mensajes: totalMessages,
            preguntas: questions, respuestas: answers
        },
        actividad_diaria: [...days].sort(([a], [b]) => a.localeCompare(b))
            .map(([fecha_utc, mensajes]) => ({ fecha_utc, mensajes })),
        temas: [...topics].sort(([a], [b]) => a.localeCompare(b))
            .map(([tema, conversaciones]) => ({ tema, conversaciones }))
    };
}

export const API = {
    async getStats() {
        const { stats, actividad_diaria } = await snapshot();
        return { stats, actividad_diaria };
    },
    async getTopics() {
        const { temas } = await snapshot();
        return { temas };
    },
    async getConversations(filters = {}, cursor = null) {
        const { conversations } = await snapshot();
        const filtered = conversations.filter(c => {
            const day = String(c.creada_en || "").slice(0, 10);
            return (!filters.tema || String(c.tema_id) === String(filters.tema)) &&
                (!filters.desde || day >= filters.desde) &&
                (!filters.hasta || day <= filters.hasta);
        });
        const offset = Number(cursor || 0);
        return {
            conversations: filtered.slice(offset, offset + CONFIG.PAGE_SIZE),
            next_cursor: offset + CONFIG.PAGE_SIZE < filtered.length ? offset + CONFIG.PAGE_SIZE : null
        };
    },
    getMessages(id, cursor = null) {
        return listMessages(id, Number(cursor || 0));
    }
};
