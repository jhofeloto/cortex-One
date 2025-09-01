# Cortex Energy Investment Management Platform

## Visión General del Proyecto
- **Nombre**: Cortex Energy Investment Management Platform
- **Objetivo**: Sistema completo de gestión de inversiones en proyectos de energía para el fondo de capital Cortex
- **Características Principales**: 
  - Dashboard ejecutivo con métricas clave
  - Gestión de proyectos de energía (solar, eólica, hidráulica, almacenamiento, etc.)
  - Seguimiento de inversiones y rendimiento financiero
  - Análisis de portfolio y reporting
  - Due diligence tracking
  - Gestión documental

## URLs de Acceso
- **Aplicación en Vivo**: https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev
- **API Dashboard**: https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev/api/dashboard
- **GitHub**: [Pendiente de configuración]

## Arquitectura de Datos

### Modelos de Datos Principales
1. **Proyectos de Energía**
   - Información básica (nombre, código, tecnología, capacidad)
   - Estados del proyecto (pipeline, desarrollo, construcción, operacional)
   - Etapas de inversión (early stage, development, ready to build, etc.)
   - Métricas financieras (IRR, NPV, periodo de recuperación)

2. **Compañías**
   - Desarrolladores, utilities, contratistas, inversores
   - Información de contacto y clasificación por tipo

3. **Inversiones**
   - Montos de inversión por proyecto
   - Tipos de inversión (equity, debt, mezzanine)
   - Estados de inversión (committed, deployed, exited)
   - Porcentajes de propiedad

4. **Métricas Financieras**
   - Ingresos y EBITDA
   - Valoraciones actuales
   - Generación energética
   - Precios PPA

5. **Due Diligence**
   - Categorías (técnico, comercial, legal, financiero, ambiental)
   - Estados y asignaciones
   - Fechas límite y hallazgos

### Servicios de Almacenamiento
- **Base de Datos**: Cloudflare D1 (SQLite distribuido globalmente)
- **Archivos Estáticos**: Cloudflare Pages
- **Modo Local**: SQLite local para desarrollo con `--local`

### Flujo de Datos
1. **Dashboard**: Agregaciones en tiempo real de proyectos, inversiones y métricas
2. **API RESTful**: Endpoints para CRUD de todas las entidades
3. **Analytics**: Distribución por tecnología y pipeline de inversiones
4. **Reporting**: Performance del portfolio y métricas consolidadas

## Guía de Usuario

### Dashboard Principal
- **Métricas Resumen**: Total de proyectos, inversiones, montos desembolsados y comprometidos
- **Distribución por Tecnología**: Gráfico circular con breakdown por tipo de energía
- **Pipeline de Inversiones**: Gráfico de barras por etapa de desarrollo
- **Proyectos Recientes**: Lista de últimos proyectos agregados al sistema

### Gestión de Proyectos
- **Vista de Lista**: Tabla filtrable por estado, tecnología y etapa
- **Filtros Avanzados**: Múltiples criterios de búsqueda
- **Información Detallada**: Métricas financieras, inversiones asociadas, documentos

### Navegación
- **Dashboard**: Vista ejecutiva con métricas clave
- **Proyectos**: Gestión completa de proyectos de energía
- **Inversiones**: [En desarrollo] Gestión de inversiones
- **Portfolio**: [En desarrollo] Análisis de rendimiento

## Datos de Muestra Incluidos
- **5 Proyectos de Energía**: Solar, eólica, hidráulica y almacenamiento
- **5 Compañías**: Desarrolladores y contratistas
- **5 Inversiones**: $317.5M en compromisos totales
- **Métricas Financieras**: Datos históricos y proyecciones
- **Due Diligence**: Items de ejemplo en diferentes estados
- **Documentos**: Referencias a documentos clave del proyecto

## Estado del Desarrollo

### ✅ Funciones Completadas
- [x] Estructura de base de datos completa
- [x] API backend con Hono framework
- [x] Dashboard ejecutivo con visualizaciones
- [x] Gestión básica de proyectos
- [x] Sistema de filtros y búsqueda
- [x] Integración con Cloudflare D1
- [x] Interfaz responsiva con Tailwind CSS
- [x] Gráficos interactivos con Chart.js

### 🔄 URIs Funcionales Actualmente
- `GET /` - Dashboard principal
- `GET /api/dashboard` - Métricas del dashboard
- `GET /api/projects` - Lista de proyectos (con filtros)
- `GET /api/projects/:id` - Detalle de proyecto específico
- `POST /api/projects` - Crear nuevo proyecto
- `GET /api/companies` - Lista de compañías
- `POST /api/companies` - Crear nueva compañía
- `POST /api/investments` - Crear nueva inversión
- `GET /api/portfolio/performance` - Performance del portfolio
- `GET /api/analytics/technology-allocation` - Distribución por tecnología
- `GET /api/analytics/investment-pipeline` - Pipeline de inversiones

### 🚧 Funciones Pendientes
- [ ] Sistema de autenticación y roles de usuario
- [ ] Módulo completo de gestión de inversiones
- [ ] Reportes financieros avanzados
- [ ] Gestión de documentos con upload
- [ ] Notificaciones y alertas
- [ ] Dashboard de due diligence
- [ ] Exportación de datos (Excel, PDF)
- [ ] API para integración con sistemas externos

### 📈 Próximos Pasos Recomendados
1. **Implementar autenticación**: Sistema de login con roles diferenciados
2. **Completar módulo de inversiones**: CRUD completo y workflows
3. **Dashboard de due diligence**: Tracking detallado de progreso
4. **Reportes avanzados**: Generación automática de reportes
5. **Sistema de notificaciones**: Alertas por email y en plataforma
6. **Integración externa**: APIs para sistemas contables/ERP
7. **Móvil responsive**: Optimización para dispositivos móviles
8. **Testing automatizado**: Suite de tests para APIs y frontend

## Tecnologías Utilizadas
- **Backend**: Hono Framework (TypeScript)
- **Frontend**: HTML5, TailwindCSS, Chart.js, FontAwesome
- **Base de Datos**: Cloudflare D1 (SQLite)
- **Deployment**: Cloudflare Pages
- **Desarrollo**: Vite, Wrangler, PM2
- **Versionado**: Git

## Configuración de Desarrollo

### Prerrequisitos
```bash
Node.js 18+
npm o yarn
Wrangler CLI
```

### Instalación Local
```bash
# Clonar proyecto
git clone [repository-url]
cd cortex-energy-investment

# Instalar dependencias
npm install

# Configurar base de datos local
npm run db:migrate:local
npm run db:seed

# Iniciar desarrollo
npm run build
npm run dev:d1
```

### Scripts Disponibles
- `npm run dev` - Servidor de desarrollo con Vite
- `npm run dev:d1` - Desarrollo con D1 local
- `npm run build` - Build para producción
- `npm run deploy` - Deploy a Cloudflare Pages
- `npm run db:migrate:local` - Aplicar migraciones localmente
- `npm run db:seed` - Insertar datos de prueba
- `npm run test` - Verificar funcionamiento

## Despliegue en Producción
- **Plataforma**: Cloudflare Pages
- **Estado**: ✅ Activo en desarrollo
- **Stack Técnico**: Hono + TypeScript + Cloudflare D1 + TailwindCSS
- **Última Actualización**: 2025-09-01

---

**Desarrollado para Cortex Capital - Sistema de Gestión de Inversiones en Energía**