
import { CONFIG } from "./config.js";

async function request(path, params = {}) {

    if (!CONFIG.API_URL.startsWith("https://")) {
        throw new Error("Configura la URL HTTP API en config.js.");
    }

    const base = CONFIG.API_URL.replace(/\/+$/, "");
    const url = new URL(`${base}${path}`);

    Object.entries(params).forEach(([key, value]) => {

        if (
            value !== undefined &&
            value !== null &&
            value !== ""
        ) {
            url.searchParams.set(key, value);
        }

    });

    const controller = new AbortController();

    const timeout = setTimeout(() => {
        controller.abort();
    }, CONFIG.REQUEST_TIMEOUT);

    try {

        const response = await fetch(url, {
            method: "GET",
            headers: {
                Accept: "application/json"
            },
            signal: controller.signal,
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(`La API devolvió HTTP ${response.status}.`);
        }

        const data = await response.json();

        if (data.ok === false) {
            throw new Error("La API no pudo completar la consulta.");
        }

        return data;

    } catch (error) {

        if (error.name === "AbortError") {
            throw new Error("Se agotó el tiempo de espera de la API.");
        }

        throw error;

    } finally {

        clearTimeout(timeout);

    }

}

export const API = {

    getStats() {

        return request(CONFIG.ROUTES.STATS);

    },

    getTopics() {

        return request(CONFIG.ROUTES.TOPICS);

    },

    getConversations(filters = {}, cursor = null) {

        return request(CONFIG.ROUTES.CONVERSATIONS, {

            limit: CONFIG.PAGE_SIZE,
            cursor,
            tema_id: filters.tema,

            [CONFIG.FILTERS.FROM]: filters.desde,

            [CONFIG.FILTERS.TO]: filters.hasta

        });

    },

    getMessages(conversationId, cursor = null) {

        const id = encodeURIComponent(conversationId);

        return request(
            `${CONFIG.ROUTES.CONVERSATIONS}/${id}/messages`,
            {
                limit: 50,
                cursor
            }
        );

    }

};
