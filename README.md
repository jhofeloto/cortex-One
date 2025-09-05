# Cortex Energy Investment Management Platform

## Visión General del Proyecto
- **Nombre**: Cortex Energy Investment Management Platform
- **Objetivo**: Sistema completo de gestión de inversiones en proyectos de energía para el fondo de capital Cortex
- **Características Principales**: 
  - Dashboard ejecutivo con métricas clave
  - Gestión de proyectos de energía (solar, eólica, hidráulica, almacenamiento, etc.)
  - Seguimiento de inversiones y rendimiento financiero
  - Análisis de portfolio y reporting
  - **🆕 Integración con Google Sheets** para sincronización de datos
  - **🆕 Sistema de migración de datos** desde fuentes externas

## URLs de Acceso
- **Aplicación en Vivo**: https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev
- **API Dashboard**: https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev/api/dashboard
- **GitHub Repository**: https://github.com/jhofeloto/cortex-One

## 🎯 Estado Actual - Datos Reales Integrados
**✅ Sistema funcionando con 62 proyectos reales migrados desde Google Sheets**

### Resumen de Datos Actuales
- **Proyectos Totales**: 62 proyectos reales (sin datos de ejemplo)
- **Inversión Total**: $1.76 mil millones USD
- **Tecnología Dominante**: 62 proyectos solares (100% del portfolio actual)
- **Capacidad Total**: 1,637.51 MW
- **Países**: Colombia, Panamá, Argentina, Brasil, Ecuador y otros
- **Estado**: Todos en desarrollo

### Ejemplos de Proyectos Reales Integrados
- **P-001 "Parque Fotovoltaico GD - Las Hojas"** (Colombia) - Solar 0.99 MW
- **P-013 "PV Sahagun"** (Colombia) - Solar 400 MW  
- **P-015 "Patagonia Norte I"** (Argentina) - Solar 20 MW
- **P-017 "Veraguas Solar"** (Panamá) - Solar 20 MW
- **P-019 "Generación Solar Distribuida Ecuador"** (Ecuador) - Solar 600 MW

## Arquitectura de Datos

### Fuentes de Datos
1. **Google Sheets**: Fuente principal de datos reales
   - **Sheet ID**: 1hcUoJDCGpJ2KTQV3E-GRJpDy36lcwdTQ58aczuQnsbw
   - **Tab**: Projects_Pipeline
   - **Sincronización**: Automática vía Google Sheets API

2. **Base de Datos Local**: Cloudflare D1 (SQLite)
   - **Almacenamiento**: Datos unificados tras migración
   - **Tablas**: Proyectos, Inversiones, Compañías consolidadas

### Modelos de Datos Principales
1. **Proyectos de Energía** (62 proyectos reales)
   - Información básica (nombre, código, tecnología, capacidad)
   - Estados del proyecto (desarrollo = 100% actual)
   - Métricas financieras integradas desde Google Sheets

2. **Compañías** (5 compañías desarrolladoras)
   - Desarrolladores principales: Colombia Solar Development, Panamá Solar Development
   - Información consolidada durante migración

3. **Inversiones** (62 inversiones)
   - Montos de inversión por proyecto
   - Estado actual: committed (en proceso)
   - Datos migrados desde Projects_Pipeline

### Servicios de Almacenamiento
- **Base de Datos**: Cloudflare D1 (SQLite distribuido globalmente)
- **Archivos Estáticos**: Cloudflare Pages
- **Integración**: Google Sheets API para sincronización
- **Modo Local**: SQLite local para desarrollo con `--local`

### Flujo de Datos
1. **Google Sheets → Sistema**: Migración inteligente con mapping automático
2. **Dashboard**: Métricas en tiempo real de proyectos reales
3. **API RESTful**: Endpoints para gestión completa de datos
4. **Analytics**: Distribución por tecnología y geografía real

## Guía de Usuario

### Dashboard Principal
- **Métricas Resumen**: 62 proyectos, $1.76B inversión total, 1,637.51 MW capacidad
- **Distribución por Tecnología**: 100% solar (según datos reales actuales)
- **Proyectos Recientes**: Lista de proyectos reales migrados
- **Geografía**: Distribución por Colombia, Panamá, Argentina, Brasil, Ecuador

### Google Sheets Integration
- **Configuración**: Modal para configurar Google Sheets API
- **Sincronización**: Botón para sincronizar datos automáticamente
- **Migración**: Sistema completo de migración de datos
- **Mapping Inteligente**: Reconocimiento automático de campos en español/inglés

### Gestión de Proyectos
- **Vista de Lista**: 62 proyectos reales con filtros funcionales
- **Datos Reales**: Información migrada directamente desde tu Google Sheets
- **Información Detallada**: Métricas financieras, ubicación, desarrollador

## Estado del Desarrollo

### ✅ Funciones Completadas Recientemente
- [x] **Integración Google Sheets API** - Conexión completa con tu spreadsheet
- [x] **Sistema de Migración de Datos** - 62 proyectos migrados exitosamente
- [x] **Limpieza de Datos de Ejemplo** - Solo datos reales en el sistema
- [x] **Mapping Inteligente** - Reconocimiento automático de campos
- [x] **Dashboard con Datos Reales** - Métricas actualizadas con tus proyectos
- [x] **Consolidación de Datos** - Unificación en tablas principales

### 🔄 URIs Funcionales Actuales

**Frontend:**
- `GET /` - Dashboard principal con tus 62 proyectos reales
- Sección Dashboard: Métricas reales ($1.76B, 1,637.51 MW)
- Sección Proyectos: Tabla con tus 62 proyectos de Google Sheets
- Sección Google Sheets: Configuración y sincronización

**API Backend:**
- `GET /api/dashboard` - Métricas de tus proyectos reales
- `GET /api/projects` - Lista de tus 62 proyectos migrados
- `GET /api/sheets/sync` - Sincronización con Google Sheets
- `POST /api/data/migrate-pipeline` - Migración de datos
- `GET /api/analytics/technology-allocation` - Análisis real de tu portfolio

### 📊 Datos Verificados y Activos
**Resultado de la última migración (2025-09-05):**
- ✅ **62 proyectos** migrados exitosamente
- ✅ **5 compañías** consolidadas  
- ✅ **62 inversiones** creadas automáticamente
- ✅ **0 errores** en el proceso
- ✅ **Datos de ejemplo eliminados** - Solo datos reales activos

### 📈 Próximos Pasos Recomendados
1. **Explorar Dashboard** - Revisar métricas de tus proyectos reales
2. **Validar Datos Migrados** - Verificar precisión de la información
3. **Configurar Sincronización Automática** - Schedule para updates regulares
4. **Ampliar Análisis** - Gráficos por geografía y desarrollador
5. **Deploy a Producción** - Cloudflare Pages para acceso permanente

## Tecnologías Utilizadas
- **Backend**: Hono Framework (TypeScript)
- **Frontend**: HTML5, TailwindCSS, Chart.js, FontAwesome
- **Base de Datos**: Cloudflare D1 (SQLite)
- **Integración**: Google Sheets API v4
- **Deployment**: Cloudflare Pages
- **Desarrollo**: Vite, Wrangler, PM2

## Despliegue en Producción
- **Plataforma**: Cloudflare Pages
- **Estado**: ✅ Activo en desarrollo con datos reales
- **Stack Técnico**: Hono + TypeScript + Cloudflare D1 + Google Sheets API
- **Última Actualización**: 2025-09-05 - Migración completa de datos reales

---

**Desarrollado para Cortex Capital - Sistema de Gestión de Inversiones en Energía**
**🎉 Ahora funcionando con tus 62 proyectos reales integrados desde Google Sheets**