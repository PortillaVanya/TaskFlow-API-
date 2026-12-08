/**
 * Especificacion OpenAPI 3.0 ("Just Enough Documentation") para TaskFlow API.
 */
function buildOpenApiSpec(version = '1.0.0') {
  return {
    openapi: '3.0.3',
    info: {
      title: 'TaskFlow API — Laboratorio DevOps & DevSecOps',
      version,
      description:
        'API de gestion de tareas y entregas para demostrar CI/CD, Docker, Seguridad OWASP, Blue-Green Deployment y Documentacion Viva.'
    },
    servers: [{ url: '/', description: 'Servidor actual' }],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-key',
          description: 'Clave de API configurada via variable de entorno API_KEY'
        }
      },
      schemas: {
        Task: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            title: { type: 'string', example: 'Configurar pipeline CI/CD' },
            category: {
              type: 'string',
              enum: ['feature', 'correctivo', 'adaptativo', 'perfectivo', 'preventivo'],
              example: 'feature'
            },
            completed: { type: 'boolean', example: false },
            createdAt: { type: 'string', format: 'date-time' }
          }
        },
        NewTask: {
          type: 'object',
          required: ['title'],
          properties: {
            title: { type: 'string', minLength: 3, maxLength: 100, example: 'Implementar escaneo DevSecOps' },
            category: {
              type: 'string',
              enum: ['feature', 'correctivo', 'adaptativo', 'perfectivo', 'preventivo'],
              default: 'feature'
            }
          }
        }
      }
    },
    paths: {
      '/health': {
        get: {
          tags: ['Observabilidad'],
          summary: 'Healthcheck del contenedor/servicio',
          responses: {
            200: { description: 'Servicio saludable' }
          }
        }
      },
      '/version': {
        get: {
          tags: ['Despliegue'],
          summary: 'Muestra version y slot activo (Blue / Green)',
          responses: {
            200: { description: 'Version y entorno activo' }
          }
        }
      },
      '/api/tasks': {
        get: {
          tags: ['Tareas'],
          summary: 'Listar tareas del proyecto',
          responses: {
            200: {
              description: 'Lista de tareas',
              content: {
                'application/json': {
                  schema: { type: 'array', items: { $ref: '#/components/schemas/Task' } }
                }
              }
            }
          }
        },
        post: {
          tags: ['Tareas'],
          summary: 'Crear una nueva tarea (requiere API Key)',
          security: [{ ApiKeyAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/NewTask' }
              }
            }
          },
          responses: {
            201: { description: 'Tarea creada' },
            400: { description: 'Datos invalidos (validacion de entrada)' },
            401: { description: 'Falta header x-api-key' },
            403: { description: 'API Key invalida' }
          }
        }
      },
      '/api/tasks/{id}/complete': {
        patch: {
          tags: ['Tareas'],
          summary: 'Marcar tarea como completada (requiere API Key)',
          security: [{ ApiKeyAuth: [] }],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'integer' } }
          ],
          responses: {
            200: { description: 'Tarea actualizada' },
            404: { description: 'Tarea no encontrada' }
          }
        }
      },
      '/api/tasks/{id}': {
        delete: {
          tags: ['Tareas'],
          summary: 'Eliminar una tarea (requiere API Key)',
          security: [{ ApiKeyAuth: [] }],
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'integer' } }
          ],
          responses: {
            204: { description: 'Tarea eliminada' },
            404: { description: 'Tarea no encontrada' }
          }
        }
      }
    }
  };
}

module.exports = { buildOpenApiSpec };
