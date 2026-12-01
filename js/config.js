
export const CONFIG = {

    API_URL: "COLOCA_AQUI_TU_HTTP_API",

    WS_URL: "COLOCA_AQUI_TU_WEBSOCKET_API",

    ROUTES: {
        STATS: "/monitor/stats",
        TOPICS: "/monitor/topics",
        CONVERSATIONS: "/monitor/conversations"
    },

    FILTERS: {
        FROM: "fecha_desde",
        TO: "fecha_hasta"
    },

    PAGE_SIZE: 10,

    REQUEST_TIMEOUT: 15000,

    RECONNECT_INITIAL: 2000,

    RECONNECT_MAX: 30000,

    MAX_EVENTS: 30

};
