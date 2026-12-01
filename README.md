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

Configurar las URL de API Gateway HTTP y WebSocket en `js/config.js`.

Ejecutar la aplicación mediante Live Server o GitHub Pages.

## Seguridad

Este proyecto utiliza la modalidad DEMO simplificada. No requiere Cognito, JWT ni tickets WebSocket.

Únicamente deben utilizarse datos ficticios. Las credenciales privadas permanecen en los servicios correspondientes y nunca en el frontend.

## Estado del proyecto

En desarrollo. Pendiente de validar la integración con las API desplegadas en AWS y las pruebas de aceptación.