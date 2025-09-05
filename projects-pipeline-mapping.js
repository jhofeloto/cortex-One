// Mapeo específico para la estructura Projects_Pipeline
// Basado en los datos reales de la hoja de Google Sheets

export const PROJECTS_PIPELINE_MAPPING = {
  // Mapeo de headers españoles/específicos a campos estándar
  fieldMapping: {
    // Identificación del proyecto
    'P-001': 'project_code',
    'project_id': 'project_code',
    'codigo_proyecto': 'project_code',
    
    // Nombre del proyecto
    'Parque Fotovoltaico GD - Las Hojas': 'project_name',
    'nombre_proyecto': 'project_name',
    'project_name': 'project_name',
    'nombre': 'project_name',
    
    // Ubicación
    'Colombia': 'country',
    'pais': 'country',
    'country': 'country',
    
    'El Dovio': 'location',
    'ubicacion': 'location',
    'location': 'location',
    'ciudad': 'location',
    
    // Capacidad
    '5.04': 'capacity_mw',
    'capacidad_mw': 'capacity_mw',
    'capacity_mw': 'capacity_mw',
    'capacidad': 'capacity_mw',
    'potencia': 'capacity_mw',
    
    // Tecnología
    'Solar Fotovoltaica': 'technology',
    'tecnologia': 'technology',
    'technology': 'technology',
    'tipo': 'technology',
    
    // Estado/Etapa
    'Prefactibilidad': 'stage',
    'etapa': 'stage',
    'stage': 'stage',
    'estado': 'status',
    'status': 'status',
    
    // Información financiera
    'inversion': 'investment_amount',
    'investment_amount': 'investment_amount',
    'monto_inversion': 'investment_amount',
    'capex': 'investment_amount',
    
    'tir': 'irr',
    'irr': 'irr',
    'rentabilidad': 'irr',
    
    'van': 'npv',
    'npv': 'npv',
    'valor_actual_neto': 'npv',
    
    // Fechas
    'fecha_inicio': 'start_date',
    'start_date': 'start_date',
    'fecha_cod': 'cod_date',
    'cod_date': 'cod_date',
    'fecha_comercial': 'cod_date',
    
    // Enlaces y documentos
    'enlace': 'drive_link',
    'drive_link': 'drive_link',
    'documentos': 'drive_link',
    'carpeta': 'drive_link'
  },
  
  // Valores válidos para campos específicos
  validValues: {
    technology: {
      'Solar Fotovoltaica': 'solar',
      'Solar': 'solar',
      'Fotovoltaica': 'solar',
      'PV': 'solar',
      'Eólica': 'wind',
      'Wind': 'wind',
      'Viento': 'wind',
      'Hidráulica': 'hydro',
      'Hydro': 'hydro',
      'Agua': 'hydro',
      'Baterías': 'battery',
      'Battery': 'battery',
      'Almacenamiento': 'battery',
      'Geotérmica': 'geothermal',
      'Biomasa': 'biomass',
      'Hidrógeno': 'hydrogen',
      'Nuclear': 'nuclear',
      'Transmisión': 'transmission',
      'Transmission': 'transmission'
    },
    
    stage: {
      'Prefactibilidad': 'early_stage',
      'Pre-factibilidad': 'early_stage',
      'Identificación': 'early_stage',
      'Early Stage': 'early_stage',
      
      'Factibilidad': 'development',
      'Desarrollo': 'development',
      'Development': 'development',
      'Estructuración': 'development',
      'Fase 2': 'development',
      
      'Listo para Construcción': 'ready_to_build',
      'Ready to Build': 'ready_to_build',
      'RTB': 'ready_to_build',
      
      'Construcción': 'under_construction',
      'Under Construction': 'under_construction',
      'En Construcción': 'under_construction',
      
      'Operación': 'operational',
      'Operational': 'operational',
      'En Operación': 'operational',
      'COD': 'operational',
      
      'Salida': 'exit',
      'Exit': 'exit',
      'Vendido': 'exit'
    },
    
    status: {
      'Activo': 'development',
      'Active': 'development',
      'En Desarrollo': 'development',
      'Pipeline': 'pipeline',
      'Construcción': 'construction',
      'Construction': 'construction',
      'Operacional': 'operational',
      'Operational': 'operational',
      'Cancelado': 'cancelled',
      'Cancelled': 'cancelled',
      'Detenido': 'cancelled'
    }
  },
  
  // Función para normalizar headers detectados automáticamente
  normalizeHeader: (header) => {
    if (!header) return 'unknown_field';
    
    // Convertir a lowercase y limpiar
    const cleaned = header.toString().toLowerCase()
      .replace(/[áàäâ]/g, 'a')
      .replace(/[éèëê]/g, 'e')
      .replace(/[íìïî]/g, 'i')
      .replace(/[óòöô]/g, 'o')
      .replace(/[úùüû]/g, 'u')
      .replace(/[ñ]/g, 'n')
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
    
    // Mapeo específico por patrones
    if (cleaned.includes('proyecto') || cleaned.includes('project')) {
      if (cleaned.includes('codigo') || cleaned.includes('code') || cleaned.includes('id')) {
        return 'project_code';
      }
      if (cleaned.includes('nombre') || cleaned.includes('name')) {
        return 'project_name';
      }
    }
    
    if (cleaned.includes('capacidad') || cleaned.includes('capacity') || cleaned.includes('mw') || cleaned.includes('potencia')) {
      return 'capacity_mw';
    }
    
    if (cleaned.includes('tecnologia') || cleaned.includes('technology') || cleaned.includes('tipo')) {
      return 'technology';
    }
    
    if (cleaned.includes('pais') || cleaned.includes('country')) {
      return 'country';
    }
    
    if (cleaned.includes('ubicacion') || cleaned.includes('location') || cleaned.includes('ciudad')) {
      return 'location';
    }
    
    if (cleaned.includes('etapa') || cleaned.includes('stage') || cleaned.includes('fase')) {
      return 'stage';
    }
    
    if (cleaned.includes('estado') || cleaned.includes('status')) {
      return 'status';
    }
    
    if (cleaned.includes('inversion') || cleaned.includes('investment') || cleaned.includes('capex')) {
      return 'investment_amount';
    }
    
    if (cleaned.includes('tir') || cleaned.includes('irr') || cleaned.includes('rentabilidad')) {
      return 'irr';
    }
    
    if (cleaned.includes('van') || cleaned.includes('npv')) {
      return 'npv';
    }
    
    if (cleaned.includes('fecha') || cleaned.includes('date')) {
      if (cleaned.includes('inicio') || cleaned.includes('start')) {
        return 'start_date';
      }
      if (cleaned.includes('cod') || cleaned.includes('comercial')) {
        return 'cod_date';
      }
      return 'date';
    }
    
    if (cleaned.includes('enlace') || cleaned.includes('link') || cleaned.includes('drive') || cleaned.includes('documento')) {
      return 'drive_link';
    }
    
    return cleaned;
  },
  
  // Función para normalizar valores
  normalizeValue: (value, fieldType) => {
    if (!value || value === '') return null;
    
    const stringValue = value.toString().trim();
    
    switch (fieldType) {
      case 'technology':
        return PROJECTS_PIPELINE_MAPPING.validValues.technology[stringValue] || stringValue.toLowerCase();
      
      case 'stage':
        return PROJECTS_PIPELINE_MAPPING.validValues.stage[stringValue] || stringValue.toLowerCase();
      
      case 'status':
        return PROJECTS_PIPELINE_MAPPING.validValues.status[stringValue] || stringValue.toLowerCase();
      
      case 'capacity_mw':
      case 'investment_amount':
      case 'irr':
      case 'npv':
        // Limpiar números
        const cleanNumber = stringValue.replace(/[$,\s]/g, '').replace(/[^\d.-]/g, '');
        const number = parseFloat(cleanNumber);
        return isNaN(number) ? null : number;
      
      case 'start_date':
      case 'cod_date':
      case 'date':
        // Parsear fechas en varios formatos
        try {
          const date = new Date(stringValue);
          if (!isNaN(date.getTime())) {
            return date.toISOString().split('T')[0]; // YYYY-MM-DD
          }
        } catch (error) {
          // Intentar formatos específicos
          const dateFormats = [
            /(\d{1,2})\/(\d{1,2})\/(\d{4})/, // MM/DD/YYYY
            /(\d{1,2})-(\d{1,2})-(\d{4})/, // MM-DD-YYYY
            /(\d{4})-(\d{1,2})-(\d{1,2})/, // YYYY-MM-DD
          ];
          
          for (const format of dateFormats) {
            const match = stringValue.match(format);
            if (match) {
              try {
                const date = new Date(match[3], match[1] - 1, match[2]);
                if (!isNaN(date.getTime())) {
                  return date.toISOString().split('T')[0];
                }
              } catch (e) {
                continue;
              }
            }
          }
        }
        return stringValue; // Retornar original si no se puede parsear
      
      default:
        return stringValue;
    }
  }
};