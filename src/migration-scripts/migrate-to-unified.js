// Script para migrar datos de projects_pipeline a estructura unificada
export async function migrateProjectsPipelineToUnified(db) {
  console.log('🔄 Iniciando migración de Projects_Pipeline a estructura unificada...');
  
  try {
    // 1. Obtener todos los datos de projects_pipeline
    const pipelineData = await db.prepare(`
      SELECT * FROM projects_pipeline ORDER BY source_row_id
    `).all();

    console.log(`📊 Encontrados ${pipelineData.results.length} registros para migrar`);

    let migrated = 0;
    let errors = 0;
    const errorDetails = [];

    // 2. Procesar cada registro
    for (const record of pipelineData.results) {
      try {
        const parsedData = JSON.parse(record.parsed_data);
        
        // Mapear campos a la nueva estructura
        const projectData = {
          project_code: parsedData.project_id || `P-${String(record.source_row_id).padStart(3, '0')}`,
          project_name: parsedData.project_name || 'Unnamed Project',
          country: parsedData.country || 'Unknown',
          municipality: parsedData.municipality || null,
          area_ha: parseFloat(parsedData.area_ha) || null,
          
          technology: parsedData.technology || 'solar',
          capacity_mw_ac: parseFloat(parsedData.capacity_mw) || null,
          capacity_mw_dc: parseFloat(parsedData['original_Capacity_MWp_DC']) || null,
          energy_mwh_yr: parseFloat(parsedData['original_Energy_MWh_yr']?.replace(/,/g, '')) || null,
          
          project_stage: parsedData.stage || 'unknown',
          status: parsedData.status || 'unknown',
          status_en: parsedData['original_Status EN'] || parsedData.status,
          priority: parsedData.priority || null,
          
          estimated_capex_usd: parseFloat(parsedData.investment_amount) || null,
          estimated_opex_usd_yr: parseFloat(parsedData.estimated_opex_usd_yr?.replace(/[\$,]/g, '')) || null,
          expected_irr: parseFloat(parsedData.irr) || null,
          financials_estimated: parsedData.financials_estimated || null,
          
          rtb_min_months: parseInt(parsedData.rtb_min_meses) || null,
          rtb_max_months: parseInt(parsedData.rtb_max_meses) || null,
          
          co2_reduced_tons_yr: parseFloat(parsedData.co2_reduced_tons_yr?.replace(/,/g, '')) || null,
          co2_reduced_tons_25yr: parseFloat(parsedData.co2_reduced_tons_25yr?.replace(/,/g, '')) || null,
          
          scale_per_project: parsedData.scale_per_project || null,
          project_count: parseInt(parsedData.cantidad_de_proyectos) || 1,
          mw_per_project: parseFloat(parsedData['original_MW por Proyecto']) || null,
          
          document_link: parsedData.document_link || parsedData.document || null,
          last_updated: parsedData.last_updated || null,
          
          source_sheet: record.source_sheet,
          source_row_id: record.source_row_id,
          last_synced: record.last_synced
        };

        // 3. Insertar en projects_unified
        await db.prepare(`
          INSERT INTO projects_unified (
            project_code, project_name, country, municipality, area_ha,
            technology, capacity_mw_ac, capacity_mw_dc, energy_mwh_yr,
            project_stage, status, status_en, priority,
            estimated_capex_usd, estimated_opex_usd_yr, expected_irr, financials_estimated,
            rtb_min_months, rtb_max_months,
            co2_reduced_tons_yr, co2_reduced_tons_25yr,
            scale_per_project, project_count, mw_per_project,
            document_link, last_updated,
            source_sheet, source_row_id, last_synced
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          projectData.project_code, projectData.project_name, projectData.country, 
          projectData.municipality, projectData.area_ha,
          projectData.technology, projectData.capacity_mw_ac, projectData.capacity_mw_dc, 
          projectData.energy_mwh_yr,
          projectData.project_stage, projectData.status, projectData.status_en, 
          projectData.priority,
          projectData.estimated_capex_usd, projectData.estimated_opex_usd_yr, 
          projectData.expected_irr, projectData.financials_estimated,
          projectData.rtb_min_months, projectData.rtb_max_months,
          projectData.co2_reduced_tons_yr, projectData.co2_reduced_tons_25yr,
          projectData.scale_per_project, projectData.project_count, projectData.mw_per_project,
          projectData.document_link, projectData.last_updated,
          projectData.source_sheet, projectData.source_row_id, projectData.last_synced
        ).run();

        // 4. Crear registro de inversión si hay datos financieros
        if (projectData.estimated_capex_usd && projectData.expected_irr) {
          await db.prepare(`
            INSERT INTO investments_unified (
              project_code, investment_amount_usd, investment_type, 
              expected_irr, status, notes
            ) VALUES (?, ?, 'equity', ?, 'committed', 'Migrado desde Projects_Pipeline')
          `).bind(
            projectData.project_code,
            projectData.estimated_capex_usd,
            projectData.expected_irr
          ).run();
        }

        migrated++;
        
      } catch (error) {
        errors++;
        errorDetails.push({
          row: record.source_row_id,
          error: error.message
        });
        console.error(`❌ Error migrando fila ${record.source_row_id}:`, error.message);
      }
    }

    // 5. Crear entradas de company únicas por país
    const countries = await db.prepare(`
      SELECT DISTINCT country, COUNT(*) as project_count, SUM(capacity_mw_ac) as total_capacity, SUM(estimated_capex_usd) as total_investment
      FROM projects_unified 
      WHERE country IS NOT NULL 
      GROUP BY country
    `).all();

    for (const countryData of countries.results) {
      await db.prepare(`
        INSERT OR IGNORE INTO companies_unified (
          name, type, country, description, total_projects, total_capacity_mw, total_investment_usd
        ) VALUES (?, 'developer', ?, ?, ?, ?, ?)
      `).bind(
        `${countryData.country} Energy Development`,
        countryData.country,
        `Desarrollador de proyectos de energía renovable en ${countryData.country}`,
        countryData.project_count,
        countryData.total_capacity || 0,
        countryData.total_investment || 0
      ).run();
    }

    // 6. Crear reporte de portfolio inicial
    const portfolioStats = await db.prepare(`
      SELECT 
        COUNT(*) as total_projects,
        SUM(capacity_mw_ac) as total_capacity,
        SUM(estimated_capex_usd) as total_investment,
        AVG(expected_irr) as avg_irr
      FROM projects_unified
    `).first();

    if (portfolioStats) {
      await db.prepare(`
        INSERT INTO portfolio_performance_unified (
          report_date, period_type, total_projects, total_capacity_mw, 
          total_committed_usd, total_irr_percent, notes
        ) VALUES (DATE('now'), 'migration', ?, ?, ?, ?, 'Reporte inicial de migración desde Projects_Pipeline')
      `).bind(
        portfolioStats.total_projects,
        portfolioStats.total_capacity || 0,
        portfolioStats.total_investment || 0,
        portfolioStats.avg_irr || 0
      ).run();
    }

    console.log('✅ Migración completada!');
    console.log(`📊 Estadísticas:`);
    console.log(`   - Proyectos migrados: ${migrated}`);
    console.log(`   - Errores: ${errors}`);
    console.log(`   - Países detectados: ${countries.results.length}`);
    console.log(`   - Capacidad total: ${portfolioStats?.total_capacity || 0} MW`);
    console.log(`   - Inversión total: $${(portfolioStats?.total_investment || 0).toLocaleString()}`);

    return {
      success: true,
      migrated,
      errors,
      errorDetails,
      stats: portfolioStats
    };

  } catch (error) {
    console.error('❌ Error en la migración:', error);
    throw error;
  }
}