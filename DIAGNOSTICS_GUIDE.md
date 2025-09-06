# Guía Completa de Monitoreo y Diagnóstico - Cortex Energy

## 🩺 Sistema de Diagnóstico Implementado

### **1. Acceso Rápido al Diagnóstico**

#### **Botón Flotante de Diagnóstico**
- **Ubicación**: Esquina inferior derecha (botón rojo con icono de estetoscopio)
- **Función**: Ejecuta diagnóstico completo del sistema
- **Shortcut**: Click directo para análisis inmediato

#### **Acceso por Consola**
```javascript
// Ejecutar diagnóstico completo
runFullDiagnostics();

// Función también disponible globalmente
window.runFullDiagnostics();
```

### **2. Módulos de Diagnóstico**

#### **A. Verificación de Endpoints API** ✅
**Endpoints Críticos Monitoreados:**
- `/api/projects` - Proyectos básicos
- `/api/dashboard` - Dashboard principal
- `/api/executive/hero-kpis` - KPIs ejecutivos
- `/api/executive/deal-funnel` - Embudo de deals
- `/api/executive/top-deals` - Top 10 proyectos
- `/api/multi-sheets/pipeline/stats` - Estadísticas de pipeline
- `/api/multi-sheets/milestones/stats` - Estadísticas de hitos
- `/api/multi-sheets/financials/stats` - Estadísticas financieras
- `/api/multi-sheets/documents/stats` - Estadísticas de documentos

**Métricas Medidas:**
- Código de estado HTTP
- Tiempo de respuesta (ms)
- Tamaño de datos (KB)
- Disponibilidad crítica vs no crítica

#### **B. Verificación de Base de Datos** 🗄️
**Tablas Monitoreadas:**
- `projects` (62 registros) - Proyectos principales
- `financials_data` (62 registros) - Datos financieros
- `key_milestones` (248 registros) - Hitos del proyecto
- `document_registry` (1,501 registros) - Registro de documentos
- `projects_pipeline_extended` (62 registros) - Pipeline extendido

**Verificaciones:**
- Conexión a base de datos
- Conteo de registros por tabla
- Detección de tablas faltantes

#### **C. Verificación de Frontend** 🎨
**Librerías Verificadas:**
- Chart.js - Librería de gráficos
- Axios - Cliente HTTP
- Tailwind CSS - Framework CSS

**Funciones Críticas:**
- `initializeExecutiveView` - Vista ejecutiva
- `initializePipelineDeepDive` - Pipeline profundo
- `initializeMilestonesRTB` - Hitos y RTB
- `initializeFinancials` - Análisis financiero
- `initializeDataRoom` - Sala de datos
- `showSection` - Navegación entre secciones

**Elementos DOM:**
- Verificación de existencia de secciones principales
- Validación de elementos de interfaz críticos

#### **D. Análisis de Rendimiento** ⚡
**Métricas de Performance:**
- Tiempo de carga de página
- Uso de memoria JavaScript
- Tiempo de respuesta de API crítica
- Detección de memory leaks

### **3. Sistema de Alertas Automático**

#### **Auto-Diagnóstico Ligero**
- **Frecuencia**: Cada 5 minutos
- **Función**: Verifica endpoints críticos en background
- **Alertas**: Notificación si servicios críticos fallan

#### **Niveles de Error**
- 🟢 **Success**: Todo funciona correctamente
- 🟡 **Warning**: Issues no críticos detectados
- 🔴 **Error**: Fallos críticos que afectan funcionalidad
- ⚫ **Critical**: Múltiples servicios críticos fallan

### **4. Endpoints de Debug**

#### **Estado General del Sistema**
```bash
curl http://localhost:3000/api/debug/endpoints-status
```

**Respuesta Esperada:**
```json
{
  "status": "ok",
  "timestamp": "2025-09-06T02:48:38.403Z",
  "database": {
    "connected": true,
    "tables": {
      "projects": 62,
      "financials_data": 62,
      "key_milestones": 248,
      "document_registry": 1501,
      "projects_pipeline_extended": 62
    }
  },
  "environment": {
    "hasDB": true
  }
}
```

#### **Conteo de Tabla Específica**
```bash
curl "http://localhost:3000/api/debug/table-count?table=projects"
```

### **5. Comandos de Diagnóstico en Servidor**

#### **A. Verificar Estado de PM2**
```bash
cd /home/user/webapp && pm2 status
cd /home/user/webapp && pm2 logs --nostream
```

#### **B. Probar Conectividad**
```bash
# Test básico
curl -I http://localhost:3000

# Test de endpoint específico
curl -s http://localhost:3000/api/debug/endpoints-status | jq '.'

# Test de proyectos
curl -s http://localhost:3000/api/projects | head -200
```

#### **C. Verificar Base de Datos**
```bash
cd /home/user/webapp && npx wrangler d1 execute cortex-production --local --command="SELECT COUNT(*) as total FROM projects"
```

#### **D. Reconstruir si hay Problemas**
```bash
# Proceso completo de reinicio
cd /home/user/webapp && fuser -k 3000/tcp 2>/dev/null || true
cd /home/user/webapp && npm run build
cd /home/user/webapp && pm2 restart all
```

### **6. Interpretación de Resultados**

#### **Pantalla de Diagnóstico - Secciones**

1. **Resumen General**
   - Errores Totales: Número total de fallos
   - Errores Críticos: Fallos que afectan funcionalidad principal
   - API Issues: Problemas con endpoints
   - DB Issues: Problemas con base de datos

2. **Tab API Endpoints**
   - Lista completa de endpoints con estado
   - Tiempos de respuesta y códigos HTTP
   - Identificación de servicios críticos vs opcionales

3. **Tab Base de Datos**
   - Estado de conexión a D1
   - Conteo de registros por tabla
   - Detección de inconsistencias

4. **Tab Frontend** 
   - Librerías cargadas correctamente
   - Funciones JavaScript disponibles
   - Elementos DOM presentes

5. **Tab Rendimiento**
   - Métricas de carga y memoria
   - Tiempos de respuesta de API
   - Indicadores de rendimiento general

6. **Tab Errores**
   - Lista detallada de todos los errores
   - Clasificación por criticidad
   - Timestamps y contexto de errores

### **7. Funciones de Reparación Automática**

#### **Botón "Reparar Issues"**
- Reinicializa funciones de las páginas principales
- Recarga datos si hay errores de conectividad
- Ejecuta limpieza de memoria si es necesario
- Re-ejecuta diagnóstico después de reparaciones

#### **Reparaciones Implementadas:**
1. Reinicializar vistas (Executive, Pipeline, Milestones, Financials, Data Room)
2. Verificar y recargar librerías faltantes
3. Limpiar charts anteriores para evitar duplicación
4. Resetear estado de navegación

### **8. Exportación de Diagnóstico**

#### **Botón "Exportar"**
- Genera archivo JSON con todo el diagnóstico
- Incluye timestamp, user agent, URL actual
- Útil para debugging remoto o soporte técnico

**Archivo exportado contiene:**
- Estado de todos los endpoints
- Información de base de datos
- Estado de frontend y librerías
- Métricas de rendimiento
- Log completo de errores
- Información del entorno del usuario

### **9. Resolución de Problemas Comunes**

#### **Problema: Datos no cargan en Executive View**
**Diagnóstico:**
1. Ejecutar diagnóstico completo
2. Verificar tab "API Endpoints" 
3. Buscar errores en `/api/executive/*` endpoints

**Solución:**
```bash
# Verificar que el servidor esté corriendo
curl http://localhost:3000/api/executive/hero-kpis

# Si falla, reiniciar:
cd /home/user/webapp && pm2 restart all
```

#### **Problema: Charts no aparecen**
**Diagnóstico:**
1. Tab "Frontend" - verificar Chart.js cargado
2. Consola del navegador - buscar errores JavaScript
3. Tab "Errores" - revisar errores de inicialización

**Solución:**
- Botón "Reparar Issues" en diagnóstico
- Refresh de página si persiste

#### **Problema: Base de datos vacía**
**Diagnóstico:**
1. Tab "Base de Datos" - verificar conteos
2. Si tablas están vacías, problema de migración

**Solución:**
```bash
cd /home/user/webapp && npx wrangler d1 migrations apply cortex-production --local
```

#### **Problema: Servidor no responde**
**Diagnóstico:**
```bash
cd /home/user/webapp && pm2 status
cd /home/user/webapp && pm2 logs --nostream
```

**Solución:**
```bash
cd /home/user/webapp && fuser -k 3000/tcp 2>/dev/null || true
cd /home/user/webapp && npm run build
cd /home/user/webapp && pm2 start ecosystem.config.cjs
```

### **10. Monitoreo Continuo**

#### **Indicadores de Salud**
- 🟢 **Verde**: Todos los sistemas operativos
- 🟡 **Amarillo**: Algunos servicios no críticos fallan
- 🔴 **Rojo**: Servicios críticos fallan
- ⚫ **Negro**: Sistema no funcional

#### **Umbrales de Alerta**
- **Tiempo de respuesta API**: >1000ms = Warning
- **Uso de memoria**: >50MB = Warning
- **Endpoints críticos**: >1 falla = Critical
- **Base de datos**: Sin conexión = Critical

### **11. URLs y Recursos**

#### **Aplicación Principal**
https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev

#### **Endpoints de Test Rápido**
- Base: `https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev/api/debug/endpoints-status`
- Projects: `https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev/api/projects`
- Executive: `https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev/api/executive/hero-kpis`

---

## 🚨 Procedimiento de Emergencia

Si el sistema no responde completamente:

1. **Verificación Rápida:**
   ```bash
   curl -I https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev
   ```

2. **Restart Completo:**
   ```bash
   cd /home/user/webapp
   pm2 delete all
   fuser -k 3000/tcp 2>/dev/null || true
   npm run build
   pm2 start ecosystem.config.cjs
   ```

3. **Verificar Resultado:**
   ```bash
   curl https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev/api/debug/endpoints-status
   ```

4. **Si Persiste el Problema:**
   - Revisar logs: `pm2 logs --nostream`
   - Verificar DB: `npx wrangler d1 execute cortex-production --local --command="SELECT 1"`
   - Contactar soporte técnico con archivo exportado del diagnóstico

---

**El sistema de diagnóstico está completamente implementado y disponible para uso inmediato. Utiliza el botón rojo en la esquina inferior derecha para acceder al diagnóstico completo.**