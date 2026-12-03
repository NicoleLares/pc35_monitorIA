# Monitor IA – Plataforma Conversacional

## Práctica 3.5

Aplicación web de monitoreo para una plataforma conversacional con inteligencia artificial, desarrollada con fines académicos.

## Características

- Dashboard responsivo.
- Estadísticas de conversaciones y mensajes.
- Distribución de conversaciones por tema.
- Consulta de actividad diaria.
- Historial de conversaciones.
- Filtros y paginación.
- Notificaciones WebSocket.
- Reconexión y actualización automática.

## Tecnologías

- HTML5
- CSS3
- Bootstrap 5
- JavaScript modular
- AWS Lambda Python
- Amazon API Gateway HTTP
- Amazon API Gateway WebSocket
- Amazon RDS MySQL
- GitHub Pages

## Configuración

Configurar el webhook de producción n8n y WebSocket en `js/config.js`. El Monitor consulta `listar_conversaciones` y `obtener_mensajes` vía POST. Calcula indicadores globales sobre la lista devuelta por el webhook (puede estar limitada por el backend); los filtros se aplican a la tabla, no a los indicadores. Si el historial requiere más páginas, envía `offset` y `limit` y verifica que el servidor los respete. No usa rutas `/monitor/*` que no estén desplegadas.

Ejecutar la aplicación mediante Live Server o GitHub Pages.

## Seguridad

Este proyecto utiliza la modalidad DEMO simplificada. No requiere Cognito, JWT ni tickets WebSocket.

Únicamente deben utilizarse datos ficticios. Las credenciales privadas permanecen en los servicios correspondientes y nunca en el frontend.

## Estado del proyecto

Adaptado al contrato probado en PowerShell; pendiente de prueba real en navegador, CORS y GitHub Pages.