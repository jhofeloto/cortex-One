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
- **GitHub Repository**: https://github.com/jhofeloto/cortex-One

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
- **Dashboard**: Vista ejecutiva con métricas clave, gráficos y proyectos recientes
- **Proyectos**: Gestión completa de proyectos con filtros, tabla y modal de creación
- **Inversiones**: ✅ Análisis completo de inversiones con métricas y tabla detallada
- **Portfolio**: ✅ Performance histórico, gráficos de tendencias y análisis de distribución

## Datos de Muestra Incluidos
- **5 Proyectos de Energía**: Solar, eólica, hidráulica y almacenamiento
- **5 Compañías**: Desarrolladores y contratistas
- **5 Inversiones**: $317.5M en compromisos totales
- **Métricas Financieras**: Datos históricos y proyecciones
- **Due Diligence**: Items de ejemplo en diferentes estados
- **Documentos**: Referencias a documentos clave del proyecto

## Estado del Desarrollo

### ✅ Funciones Completadas
- [x] **Estructura de base de datos completa** - Esquema robusto para gestión de inversiones
- [x] **API backend completa** - Hono framework con endpoints RESTful
- [x] **Dashboard ejecutivo** - Métricas clave, gráficos y proyectos recientes
- [x] **Gestión completa de proyectos** - CRUD, filtros, búsqueda, modal de creación
- [x] **Sección de Inversiones** - Tabla completa, métricas resumen, análisis detallado
- [x] **Sección de Portfolio** - Performance, gráficos históricos, análisis de distribución
- [x] **Sistema de navegación** - Navegación fluida entre todas las secciones
- [x] **Integración con Cloudflare D1** - Base de datos local y remota
- [x] **Interfaz responsiva** - Tailwind CSS con diseño moderno
- [x] **Gráficos interactivos** - Chart.js con múltiples tipos de visualización
- [x] **Formularios modales** - Creación de proyectos con validación

### 🔄 URIs Funcionales Actualmente

**Frontend:**
- `GET /` - Dashboard principal con navegación completa
- Sección Dashboard: Métricas, gráficos y proyectos recientes
- Sección Proyectos: Gestión completa con filtros y tabla
- Sección Inversiones: Análisis de inversiones y métricas
- Sección Portfolio: Performance y análisis histórico

**API Backend:**
- `GET /api/dashboard` - Métricas agregadas del dashboard
- `GET /api/projects` - Lista de proyectos (con filtros por estado/tecnología/etapa)
- `GET /api/projects/:id` - Detalle completo de proyecto específico
- `POST /api/projects` - Crear nuevo proyecto (modal funcional)
- `GET /api/companies` - Lista de compañías (con filtro por tipo)
- `POST /api/companies` - Crear nueva compañía
- `GET /api/investments` - Lista completa de inversiones con proyectos asociados
- `GET /api/investments/summary` - Métricas resumen de inversiones
- `POST /api/investments` - Crear nueva inversión
- `GET /api/portfolio/performance` - Historial de performance del portfolio
- `GET /api/analytics/technology-allocation` - Distribución de inversión por tecnología
- `GET /api/analytics/investment-pipeline` - Análisis del pipeline por etapa

### 🚧 Funciones Pendientes
- [ ] **Sistema de autenticación** - Login, roles de usuario, permisos
- [ ] **Modal de Nueva Inversión** - Formulario para crear inversiones desde la UI
- [ ] **Dashboard de Due Diligence** - Tracking detallado de progreso por categoría
- [ ] **Gestión de documentos** - Upload, descarga y organización de archivos
- [ ] **Reportes financieros avanzados** - Generación automática de reportes
- [ ] **Notificaciones y alertas** - Sistema de notificaciones por email/UI
- [ ] **Exportación de datos** - Excel, PDF para reportes y análisis
- [ ] **API para integración externa** - Webhooks y APIs para sistemas ERP/contables
- [ ] **Detalle de proyecto individual** - Vista completa con due diligence y documentos
- [ ] **Análisis de riesgo** - Métricas de riesgo por proyecto y portfolio

### 📈 Próximos Pasos Recomendados
1. **Modal de Nueva Inversión**: Completar CRUD de inversiones desde la UI
2. **Detalle de Proyecto**: Vista individual con due diligence, documentos y métricas
3. **Dashboard de Due Diligence**: Tracking centralizado de progreso por categoría
4. **Autenticación y Roles**: Sistema de login con permisos diferenciados
5. **Reportes PDF/Excel**: Exportación automática de análisis y performance
6. **Sistema de Notificaciones**: Alertas para hitos y fechas importantes
7. **Gestión Documental**: Upload y organización de documentos por proyecto
8. **APIs de Integración**: Conectores para sistemas ERP y contables
9. **Análisis de Riesgo**: Métricas avanzadas de riesgo y exposición
10. **Testing Automatizado**: Suite completa de tests para backend y frontend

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
git clone https://github.com/jhofeloto/cortex-One.git
cd cortex-One

# Instalar dependencias
npm install

# Configurar base de datos local
npm run db:migrate:local
npm run db:seed

# Iniciar desarrollo
npm run build
npm run dev:d1
```

### Push a GitHub
```bash
# El proyecto ya está configurado con historial git completo
# Para hacer push a GitHub:

# 1. Asegurar remote configurado
git remote add origin https://github.com/jhofeloto/cortex-One.git

# 2. Push (requiere autenticación GitHub)
git push -u origin main

# Nota: Se requiere token de acceso personal de GitHub
# Configurar en GitHub Settings > Developer settings > Personal access tokens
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