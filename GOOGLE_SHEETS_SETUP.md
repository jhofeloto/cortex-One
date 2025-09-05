# 📊 Configuración de Google Sheets para Cortex Energy

Esta guía te explica cómo configurar Google Sheets para alimentar automáticamente el sistema Cortex Energy Investment Management.

## 🎯 **¿Por qué usar Google Sheets?**

- **Familiar**: Interfaz conocida para gestión de datos
- **Colaborativo**: Múltiples usuarios pueden editar simultáneamente
- **Automático**: Sincronización automática con el sistema
- **Flexible**: Fácil de modificar estructura y datos
- **Accesible**: Disponible desde cualquier dispositivo

## 📋 **Pasos de Configuración**

### **Paso 1: Crear Google Sheet**

1. **Ir a Google Sheets**: https://sheets.google.com
2. **Crear nueva hoja**: Click en "Blank" o "En blanco"
3. **Nombrar la hoja**: "Cortex Energy Database"

### **Paso 2: Crear las Pestañas Necesarias**

Crear 5 pestañas con estos nombres exactos:

1. **Companies** - Desarrolladores y contratistas
2. **Projects** - Proyectos de energía
3. **Investments** - Inversiones de Cortex
4. **Financial_Metrics** - Métricas financieras por proyecto
5. **Portfolio_Performance** - Performance histórica del portfolio

### **Paso 3: Configurar Headers por Pestaña**

#### **Pestaña: Companies**
**Fila 1 (Headers):**
```
ID | Name | Type | Description | Website | Contact_Email | Contact_Phone | Country | Status
```

**Fila 2 (Ejemplo):**
```
1 | SolarTech Development | developer | Leading solar project developer | https://solartech.example | info@solartech.example | +1-555-0123 | USA | active
```

**Valores válidos para Type:** developer, utility, contractor, investor, other
**Valores válidos para Status:** active, inactive

#### **Pestaña: Projects**
**Fila 1 (Headers):**
```
ID | Name | Project_Code | Technology | Capacity_MW | Status | Stage | Description | Location | Country | Developer_ID | Target_Investment_USD | Expected_COD | Investment_IRR | Investment_NPV_USD | Payback_Period_Years | Last_Updated
```

**Fila 2 (Ejemplo):**
```
1 | Desert Sun Solar Farm | DSS-001 | solar | 150.5 | development | development | Large-scale solar PV facility | Phoenix, AZ | USA | 1 | 180000000 | 2025-12-15 | 12.5 | 45000000 | 7.8 | 2025-09-01
```

**Valores válidos para Technology:** solar, wind, hydro, battery, geothermal, biomass, hydrogen, nuclear, transmission, other
**Valores válidos para Status:** pipeline, development, construction, operational, decommissioned, cancelled
**Valores válidos para Stage:** early_stage, development, ready_to_build, under_construction, operational, exit

#### **Pestaña: Investments**
**Fila 1 (Headers):**
```
ID | Project_ID | Investment_Amount_USD | Investment_Date | Ownership_Percentage | Investment_Type | Status | Expected_Return | Current_Valuation_USD | Notes | Created_Date | Last_Updated
```

**Fila 2 (Ejemplo):**
```
1 | 1 | 45000000 | 2024-03-15 | 25 | equity | deployed | 12.5 | 52000000 | Initial investment in solar project | 2024-03-15 | 2025-09-01
```

**Valores válidos para Investment_Type:** equity, debt, mezzanine, convertible
**Valores válidos para Status:** committed, deployed, exited, written_off

#### **Pestaña: Financial_Metrics**
**Fila 1 (Headers):**
```
ID | Project_ID | Metric_Date | Revenue_LTM_USD | EBITDA_LTM_USD | Debt_Amount_USD | Equity_Value_USD | Enterprise_Value_USD | Generation_MWh | Capacity_Factor_Percent | Availability_Percent | PPA_Price_USD_MWh | Last_Updated
```

#### **Pestaña: Portfolio_Performance**
**Fila 1 (Headers):**
```
ID | Date | Total_Deployed_USD | Total_Committed_USD | Portfolio_Value_USD | Total_IRR_Percent | Total_MOIC | Realized_Returns_USD | Unrealized_Returns_USD | Notes
```

### **Paso 4: Configurar Permisos**

1. **Click en "Share"** (esquina superior derecha)
2. **Cambiar acceso**: "Anyone with the link" → "Viewer"
3. **Copiar link**: Guardar el link de la hoja
4. **Extraer ID**: El ID está en la URL entre `/d/` y `/edit`

**Ejemplo de URL:**
```
https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit
```
**ID:** `1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms`

### **Paso 5: Obtener API Key de Google**

1. **Google Cloud Console**: https://console.cloud.google.com/
2. **Crear proyecto** (si no tienes uno)
3. **Activar APIs**:
   - Google Sheets API
   - Google Drive API
4. **Crear credenciales**: API Key
5. **Copiar API Key**: Guardar para configuración

### **Paso 6: Configurar en Cortex Energy**

1. **Abrir aplicación**: https://3000-i0wvlncm0t7iq81r2mhq3-6532622b.e2b.dev
2. **Ir a Google Sheets**: Click en la pestaña "Google Sheets"
3. **Configurar**: Click en "Configurar Google Sheets"
4. **Completar formulario**:
   - **ID de Google Sheets**: Pegar el ID extraído
   - **API Key de Google**: Pegar la API Key
   - **Intervalo de Sincronización**: Recomendado 15 minutos
   - **Activar sincronización automática**: ✅ Marcar
   - **Hojas a Sincronizar**: Seleccionar todas
5. **Probar conexión**: Click en "Probar Conexión"
6. **Guardar**: Click en "Guardar Configuración"

## 🔄 **Funcionamiento de la Sincronización**

### **Automática**
- Se ejecuta cada 15 minutos (configurable)
- Detecta cambios en Google Sheets
- Actualiza automáticamente la base de datos
- Preserva integridad referencial

### **Manual**
- Click en "Sincronizar Ahora" desde cualquier sección
- Disponible en el dropdown "Nuevo" → "Sincronizar Sheets"
- Sincronización completa bajo demanda

### **Logs y Monitoreo**
- Historial de sincronizaciones en la sección Google Sheets
- Estados de éxito/error por hoja
- Contadores de registros sincronizados

## 📊 **Estructura de Datos Recomendada**

### **Relaciones entre Hojas**
- `Projects.Developer_ID` → `Companies.ID`
- `Investments.Project_ID` → `Projects.ID`
- `Financial_Metrics.Project_ID` → `Projects.ID`

### **Formatos de Datos**
- **Fechas**: YYYY-MM-DD (ej: 2025-12-15)
- **Números**: Sin comas ni símbolos (ej: 180000000)
- **Porcentajes**: Como decimal (ej: 25.5 para 25.5%)
- **IDs**: Números enteros únicos

### **Campos Requeridos**
- **Companies**: ID, Name, Type
- **Projects**: ID, Name, Project_Code, Technology, Status, Stage
- **Investments**: ID, Project_ID, Investment_Amount_USD, Investment_Date, Status
- **Financial_Metrics**: ID, Project_ID, Metric_Date
- **Portfolio_Performance**: ID, Date

## ⚠️ **Consideraciones Importantes**

### **Datos**
- La sincronización **sobrescribe** datos locales con Google Sheets
- Hacer backup antes de sincronizaciones masivas
- Validar datos antes de guardar en Google Sheets

### **Permisos**
- La hoja debe ser pública o compartida con el sistema
- No incluir información sensible en hojas públicas
- Usar service accounts para mayor seguridad en producción

### **Performance**
- Limitar a ~1000 filas por hoja para mejor performance
- Sincronización automática consume cuota de API
- Monitorear límites de Google Sheets API

## 🚀 **Casos de Uso Típicos**

### **Gestión de Portfolio**
1. **Actualizar métricas mensuales** en Financial_Metrics
2. **Añadir nuevos proyectos** en Projects
3. **Registrar nuevas inversiones** en Investments
4. **Actualizar performance trimestral** en Portfolio_Performance

### **Colaboración de Equipo**
1. **Investment Manager**: Actualiza inversiones y portfolio
2. **Analyst**: Mantiene métricas financieras
3. **Operations**: Gestiona proyectos y compañías
4. **Admin**: Supervisa sincronizaciones

### **Reporting Ejecutivo**
1. **Datos en tiempo real** desde Google Sheets
2. **Dashboard automático** se actualiza cada 15 minutos
3. **Reportes consistentes** para toda la organización

## 🎯 **Template Listo para Usar**

Descarga el template directamente desde la aplicación:
1. **Ir a Google Sheets section**
2. **Click "Descargar Template"**
3. **Usar estructura JSON** para crear tu hoja

## 📞 **Soporte**

Para problemas de configuración:
1. **Verificar permisos** de la hoja
2. **Validar API Key** en Google Cloud Console  
3. **Probar conexión** desde la aplicación
4. **Revisar logs** en la sección Google Sheets

---

**¡Con esta configuración, tu Google Sheet se convertirá en la fuente de datos principal para Cortex Energy Investment Management!** 🚀