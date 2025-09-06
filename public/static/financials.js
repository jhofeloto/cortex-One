/**
 * Page 4 - Financials
 * CAPEX por país, curva de costos, análisis $/MW comparativo
 */

let capexByCountryChart = null;
let costCurveChart = null;
let capexPerMwChart = null;
let financialTrendsChart = null;

/**
 * Initialize Financials Page
 */
async function initializeFinancials() {
    console.log('Initializing Financials view...');
    
    try {
        showNotification('Cargando análisis financiero...', 'info');
        
        // Load all components in parallel
        await Promise.all([
            loadFinancialStats(),
            loadCapexByCountryChart(),
            loadCostCurveChart(),
            loadCapexPerMwChart(),
            loadFinancialTrendsChart(),
            loadFinancialTable(),
            loadFinancialFilters()
        ]);
        
        showNotification('Análisis financiero cargado correctamente', 'success');
        
    } catch (error) {
        console.error('Error initializing Financials:', error);
        showNotification('Error al cargar análisis financiero: ' + error.message, 'error');
    }
}

/**
 * Load financial statistics
 */
async function loadFinancialStats() {
    try {
        const response = await axios.get('/api/multi-sheets/financials/stats');
        const stats = response.data;
        
        // Update stats cards
        document.getElementById('financials-total-capex').textContent = `$${(stats.totalCapex / 1000000).toFixed(0)}M` || '-';
        document.getElementById('financials-total-mw').textContent = stats.totalMW || '0';
        document.getElementById('financials-avg-capex-per-mw').textContent = `$${stats.avgCapexPerMW?.toLocaleString() || '0'}/MW`;
        document.getElementById('financials-countries').textContent = stats.countries || '0';
        document.getElementById('financials-total-co2-savings').textContent = `${(stats.totalCO2Savings / 1000).toFixed(0)}k tCO₂` || '-';
        document.getElementById('financials-avg-cost-per-co2').textContent = `$${stats.avgCostPerCO2?.toFixed(2) || '0'}/tCO₂`;
        
    } catch (error) {
        console.error('Error loading financial stats:', error);
        throw error;
    }
}

/**
 * Load CAPEX by Country Chart
 */
async function loadCapexByCountryChart() {
    try {
        const response = await axios.get('/api/multi-sheets/financials/capex-by-country');
        const data = response.data;
        
        const ctx = document.getElementById('capexByCountryChart');
        if (!ctx) return;
        
        // Destroy existing chart
        if (capexByCountryChart) {
            capexByCountryChart.destroy();
        }
        
        // Prepare data for chart
        const countries = data.map(item => item.country);
        const capexValues = data.map(item => item.total_capex / 1000000); // Convert to millions
        const projectCounts = data.map(item => item.project_count);
        
        // Generate colors
        const colors = [
            'rgba(59, 130, 246, 0.8)',   // Blue
            'rgba(16, 185, 129, 0.8)',   // Green
            'rgba(245, 158, 11, 0.8)',   // Yellow
            'rgba(239, 68, 68, 0.8)',    // Red
            'rgba(139, 92, 246, 0.8)',   // Purple
            'rgba(236, 72, 153, 0.8)',   // Pink
            'rgba(6, 182, 212, 0.8)',    // Cyan
            'rgba(132, 204, 22, 0.8)'    // Lime
        ];
        
        capexByCountryChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: countries,
                datasets: [{
                    label: 'CAPEX Total (M$)',
                    data: capexValues,
                    backgroundColor: colors.slice(0, countries.length),
                    borderColor: colors.slice(0, countries.length).map(color => color.replace('0.8', '1')),
                    borderWidth: 2,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                aspectRatio: 1.2,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            generateLabels: function(chart) {
                                const original = Chart.defaults.plugins.legend.labels.generateLabels;
                                const labels = original.call(this, chart);
                                
                                labels.forEach((label, index) => {
                                    label.text += ` ($${capexValues[index].toFixed(0)}M, ${projectCounts[index]} proyectos)`;
                                });
                                
                                return labels;
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const country = context.label;
                                const capex = context.parsed;
                                const index = context.dataIndex;
                                const projects = projectCounts[index];
                                return [
                                    `${country}`,
                                    `CAPEX: $${capex.toFixed(0)}M`,
                                    `Proyectos: ${projects}`,
                                    `Promedio: $${(capex / projects).toFixed(1)}M por proyecto`
                                ];
                            }
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading CAPEX by country chart:', error);
        throw error;
    }
}

/**
 * Load Cost Curve Chart
 */
async function loadCostCurveChart() {
    try {
        const response = await axios.get('/api/multi-sheets/financials/cost-curve');
        const data = response.data;
        
        const ctx = document.getElementById('costCurveChart');
        if (!ctx) return;
        
        // Destroy existing chart
        if (costCurveChart) {
            costCurveChart.destroy();
        }
        
        // Sort data by cost per MW for cost curve
        const sortedData = data.sort((a, b) => a.cost_per_mw - b.cost_per_mw);
        
        // Calculate cumulative MW
        let cumulativeMW = 0;
        const costCurveData = sortedData.map(item => {
            cumulativeMW += item.capacity_mw;
            return {
                x: cumulativeMW,
                y: item.cost_per_mw,
                project_id: item.project_id,
                project_name: item.project_name,
                capacity_mw: item.capacity_mw,
                capex_total: item.capex_total,
                technology: item.technology,
                country: item.country
            };
        });
        
        // Color by technology
        const technologyColors = {
            'Solar': 'rgba(251, 191, 36, 0.8)',     // Yellow
            'Eólica': 'rgba(59, 130, 246, 0.8)',    // Blue
            'Hidráulica': 'rgba(16, 185, 129, 0.8)', // Green
            'Biomasa': 'rgba(139, 92, 246, 0.8)',   // Purple
            'Geotérmica': 'rgba(239, 68, 68, 0.8)', // Red
            'Otras': 'rgba(156, 163, 175, 0.8)'     // Gray
        };
        
        costCurveChart = new Chart(ctx, {
            type: 'line',
            data: {
                datasets: [{
                    label: 'Curva de Costos',
                    data: costCurveData,
                    backgroundColor: (context) => {
                        const point = context.raw;
                        return technologyColors[point.technology] || technologyColors['Otras'];
                    },
                    borderColor: (context) => {
                        const point = context.raw;
                        const color = technologyColors[point.technology] || technologyColors['Otras'];
                        return color.replace('0.8', '1');
                    },
                    pointRadius: 6,
                    pointHoverRadius: 8,
                    showLine: true,
                    fill: false,
                    tension: 0.1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                aspectRatio: 1.5,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            title: () => '',
                            label: (context) => {
                                const point = context.raw;
                                return [
                                    `Proyecto: ${point.project_name || point.project_id}`,
                                    `País: ${point.country}`,
                                    `Tecnología: ${point.technology}`,
                                    `Capacidad: ${point.capacity_mw} MW`,
                                    `CAPEX: $${(point.capex_total / 1000000).toFixed(1)}M`,
                                    `Costo: $${point.y.toLocaleString()}/MW`,
                                    `MW Acumulado: ${point.x.toFixed(0)} MW`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        type: 'linear',
                        title: {
                            display: true,
                            text: 'Capacidad Acumulada (MW)'
                        },
                        ticks: {
                            callback: (value) => `${value.toLocaleString()} MW`
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: 'Costo por MW ($)'
                        },
                        ticks: {
                            callback: (value) => `$${value.toLocaleString()}`
                        }
                    }
                },
                interaction: {
                    intersect: false
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading cost curve chart:', error);
        throw error;
    }
}

/**
 * Load CAPEX per MW Comparative Chart
 */
async function loadCapexPerMwChart() {
    try {
        const response = await axios.get('/api/multi-sheets/financials/capex-per-mw-analysis');
        const data = response.data;
        
        const ctx = document.getElementById('capexPerMwChart');
        if (!ctx) return;
        
        // Destroy existing chart
        if (capexPerMwChart) {
            capexPerMwChart.destroy();
        }
        
        // Group by technology for comparison
        const technologiesData = {};
        data.forEach(item => {
            if (!technologiesData[item.technology]) {
                technologiesData[item.technology] = [];
            }
            technologiesData[item.technology].push(item.cost_per_mw);
        });
        
        // Calculate statistics for each technology
        const boxPlotData = Object.keys(technologiesData).map(tech => {
            const values = technologiesData[tech].sort((a, b) => a - b);
            const q1 = values[Math.floor(values.length * 0.25)];
            const median = values[Math.floor(values.length * 0.5)];
            const q3 = values[Math.floor(values.length * 0.75)];
            const min = values[0];
            const max = values[values.length - 1];
            
            return {
                label: tech,
                min: min,
                q1: q1,
                median: median,
                q3: q3,
                max: max,
                mean: values.reduce((a, b) => a + b, 0) / values.length,
                count: values.length
            };
        });
        
        // Create box plot using bar chart
        capexPerMwChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: boxPlotData.map(item => `${item.label}\n(${item.count} proyectos)`),
                datasets: [{
                    label: 'Promedio $/MW',
                    data: boxPlotData.map(item => item.mean),
                    backgroundColor: [
                        'rgba(251, 191, 36, 0.8)',     // Yellow - Solar
                        'rgba(59, 130, 246, 0.8)',     // Blue - Eólica
                        'rgba(16, 185, 129, 0.8)',     // Green - Hidráulica
                        'rgba(139, 92, 246, 0.8)',     // Purple - Biomasa
                        'rgba(239, 68, 68, 0.8)',      // Red - Geotérmica
                        'rgba(156, 163, 175, 0.8)'     // Gray - Otras
                    ],
                    borderColor: [
                        'rgba(251, 191, 36, 1)',
                        'rgba(59, 130, 246, 1)',
                        'rgba(16, 185, 129, 1)',
                        'rgba(139, 92, 246, 1)',
                        'rgba(239, 68, 68, 1)',
                        'rgba(156, 163, 175, 1)'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                aspectRatio: 1.5,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const index = context.dataIndex;
                                const stats = boxPlotData[index];
                                return [
                                    `Tecnología: ${stats.label}`,
                                    `Proyectos: ${stats.count}`,
                                    `Promedio: $${stats.mean.toLocaleString()}/MW`,
                                    `Mediana: $${stats.median.toLocaleString()}/MW`,
                                    `Rango: $${stats.min.toLocaleString()} - $${stats.max.toLocaleString()}`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: 'Tecnología'
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: 'Costo promedio por MW ($)'
                        },
                        ticks: {
                            callback: (value) => `$${value.toLocaleString()}`
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading CAPEX per MW chart:', error);
        throw error;
    }
}

/**
 * Load Financial Trends Chart
 */
async function loadFinancialTrendsChart() {
    try {
        const response = await axios.get('/api/multi-sheets/financials/trends');
        const data = response.data;
        
        const ctx = document.getElementById('financialTrendsChart');
        if (!ctx) return;
        
        // Destroy existing chart
        if (financialTrendsChart) {
            financialTrendsChart.destroy();
        }
        
        // Group by year and quarter
        const trendsData = {};
        data.forEach(item => {
            const quarter = item.quarter;
            if (!trendsData[quarter]) {
                trendsData[quarter] = {
                    totalCapex: 0,
                    totalMW: 0,
                    projectCount: 0,
                    avgCapexPerMW: 0
                };
            }
            trendsData[quarter].totalCapex += item.capex_total;
            trendsData[quarter].totalMW += item.capacity_mw;
            trendsData[quarter].projectCount += 1;
        });
        
        // Calculate averages and prepare chart data
        const quarters = Object.keys(trendsData).sort();
        const capexTrend = quarters.map(q => trendsData[q].totalCapex / 1000000); // Millions
        const capacityTrend = quarters.map(q => trendsData[q].totalMW);
        const projectsTrend = quarters.map(q => trendsData[q].projectCount);
        
        financialTrendsChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: quarters,
                datasets: [
                    {
                        label: 'CAPEX Total (M$)',
                        data: capexTrend,
                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                        borderColor: 'rgba(59, 130, 246, 1)',
                        borderWidth: 3,
                        fill: true,
                        tension: 0.3,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Capacidad (MW)',
                        data: capacityTrend,
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        borderColor: 'rgba(16, 185, 129, 1)',
                        borderWidth: 3,
                        fill: true,
                        tension: 0.3,
                        yAxisID: 'y1'
                    },
                    {
                        label: 'Número de Proyectos',
                        data: projectsTrend,
                        backgroundColor: 'rgba(245, 158, 11, 0.1)',
                        borderColor: 'rgba(245, 158, 11, 1)',
                        borderWidth: 3,
                        fill: false,
                        tension: 0.3,
                        yAxisID: 'y2'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                aspectRatio: 1.5,
                plugins: {
                    legend: {
                        position: 'top'
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: 'Trimestre'
                        }
                    },
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        title: {
                            display: true,
                            text: 'CAPEX (M$)'
                        },
                        ticks: {
                            callback: (value) => `$${value}M`
                        }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        title: {
                            display: true,
                            text: 'Capacidad (MW)'
                        },
                        grid: {
                            drawOnChartArea: false,
                        },
                        ticks: {
                            callback: (value) => `${value} MW`
                        }
                    },
                    y2: {
                        type: 'linear',
                        display: false,
                        position: 'right'
                    }
                },
                interaction: {
                    intersect: false
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading financial trends chart:', error);
        throw error;
    }
}

/**
 * Load financial table with filters
 */
async function loadFinancialTable() {
    try {
        // Get filter values
        const countryFilter = document.getElementById('financials-country-filter')?.value || '';
        const technologyFilter = document.getElementById('financials-technology-filter')?.value || '';
        const scaleFilter = document.getElementById('financials-scale-filter')?.value || '';
        const searchFilter = document.getElementById('financials-search')?.value || '';
        
        const params = new URLSearchParams();
        if (countryFilter) params.append('country', countryFilter);
        if (technologyFilter) params.append('technology', technologyFilter);
        if (scaleFilter) params.append('scale', scaleFilter);
        if (searchFilter) params.append('search', searchFilter);
        
        const response = await axios.get(`/api/multi-sheets/financials?${params.toString()}`);
        const financials = response.data;
        
        const tbody = document.getElementById('financials-table-body');
        if (!tbody) return;
        
        // Clear existing rows
        tbody.innerHTML = '';
        
        if (financials.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="px-6 py-4 text-center text-gray-500">
                        No hay datos financieros que coincidan con los filtros seleccionados
                    </td>
                </tr>
            `;
            return;
        }
        
        financials.forEach(financial => {
            const row = document.createElement('tr');
            row.className = 'hover:bg-gray-50';
            
            // Scale badge
            const scaleColors = {
                'Small': 'bg-blue-100 text-blue-800',
                'Medium': 'bg-yellow-100 text-yellow-800',
                'Large': 'bg-orange-100 text-orange-800',
                'Utility': 'bg-red-100 text-red-800'
            };
            
            const scaleBadge = `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${scaleColors[financial.scale] || 'bg-gray-100 text-gray-800'}">${financial.scale}</span>`;
            
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    ${financial.project_id}
                </td>
                <td class="px-6 py-4 text-sm text-gray-900">
                    ${financial.project_name || '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${financial.country || '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${financial.technology || '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${financial.capacity_mw || 0} MW
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    $${((financial.capex_total || 0) / 1000000).toFixed(1)}M
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    $${(financial.cost_per_mw || 0).toLocaleString()}/MW
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    $${(financial.cost_per_co2_25y || 0).toFixed(2)}/tCO₂
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${scaleBadge}
                </td>
            `;
            
            tbody.appendChild(row);
        });
        
    } catch (error) {
        console.error('Error loading financial table:', error);
        throw error;
    }
}

/**
 * Load filter options
 */
async function loadFinancialFilters() {
    try {
        const response = await axios.get('/api/multi-sheets/financials/filters');
        const filters = response.data;
        
        // Populate country filter
        const countrySelect = document.getElementById('financials-country-filter');
        if (countrySelect && filters.countries) {
            countrySelect.innerHTML = '<option value="">Todos los países</option>';
            filters.countries.forEach(country => {
                const option = document.createElement('option');
                option.value = country;
                option.textContent = country;
                countrySelect.appendChild(option);
            });
        }
        
        // Populate technology filter
        const technologySelect = document.getElementById('financials-technology-filter');
        if (technologySelect && filters.technologies) {
            technologySelect.innerHTML = '<option value="">Todas las tecnologías</option>';
            filters.technologies.forEach(technology => {
                const option = document.createElement('option');
                option.value = technology;
                option.textContent = technology;
                technologySelect.appendChild(option);
            });
        }
        
        // Populate scale filter
        const scaleSelect = document.getElementById('financials-scale-filter');
        if (scaleSelect && filters.scales) {
            scaleSelect.innerHTML = '<option value="">Todas las escalas</option>';
            filters.scales.forEach(scale => {
                const option = document.createElement('option');
                option.value = scale;
                option.textContent = scale;
                scaleSelect.appendChild(option);
            });
        }
        
    } catch (error) {
        console.error('Error loading financial filters:', error);
    }
}

/**
 * Apply filters to financial table
 */
function filterFinancialTable() {
    loadFinancialTable();
}

/**
 * Export financial data to CSV
 */
async function exportFinancialData() {
    try {
        showNotification('Preparando exportación de datos financieros...', 'info');
        
        const response = await axios.get('/api/multi-sheets/financials/export', {
            responseType: 'blob'
        });
        
        // Create download link
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `cortex-financials-${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        
        showNotification('Datos financieros exportados correctamente', 'success');
        
    } catch (error) {
        console.error('Error exporting financial data:', error);
        showNotification('Error al exportar datos: ' + error.message, 'error');
    }
}

/**
 * Generate financial report
 */
async function generateFinancialReport() {
    try {
        showNotification('Generando reporte financiero...', 'info');
        
        const response = await axios.get('/api/multi-sheets/financials/report');
        const report = response.data;
        
        // Create a comprehensive report window
        const reportWindow = window.open('', '_blank');
        reportWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Reporte Financiero - Cortex Capital</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    .header { text-align: center; margin-bottom: 30px; }
                    .logo { color: #3b82f6; font-size: 1.5em; font-weight: bold; }
                    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
                    .stat-card { padding: 20px; border: 1px solid #ddd; border-radius: 8px; text-align: center; }
                    .stat-value { font-size: 2em; font-weight: bold; color: #3b82f6; }
                    .stat-label { color: #666; margin-top: 5px; }
                    .summary { margin-bottom: 30px; }
                    .summary h2 { color: #1f2937; border-bottom: 2px solid #3b82f6; padding-bottom: 10px; }
                    table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
                    th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
                    th { background-color: #f8f9fa; font-weight: bold; }
                    .insights { background-color: #f0f9ff; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
                    .insights h3 { color: #1e40af; margin-bottom: 10px; }
                    .insight-item { margin-bottom: 10px; padding: 10px; background-color: white; border-radius: 4px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="logo">CORTEX CAPITAL</div>
                    <h1>Reporte Financiero Detallado</h1>
                    <p>Generado el ${new Date().toLocaleDateString('es-ES')} a las ${new Date().toLocaleTimeString('es-ES')}</p>
                </div>
                
                <div class="stats">
                    <div class="stat-card">
                        <div class="stat-value">$${(report.totalCapex / 1000000).toFixed(0)}M</div>
                        <div class="stat-label">CAPEX Total</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${report.totalMW.toLocaleString()}</div>
                        <div class="stat-label">MW Totales</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">$${report.avgCapexPerMW.toLocaleString()}</div>
                        <div class="stat-label">$/MW Promedio</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${report.countries}</div>
                        <div class="stat-label">Países</div>
                    </div>
                </div>

                <div class="insights">
                    <h3><i class="fas fa-lightbulb"></i> Insights Clave</h3>
                    <div class="insight-item">
                        <strong>Distribución Geográfica:</strong> El ${((report.topCountryCapex / report.totalCapex) * 100).toFixed(1)}% del CAPEX se concentra en ${report.topCountry}
                    </div>
                    <div class="insight-item">
                        <strong>Tecnología Dominante:</strong> ${report.topTechnology} representa el ${((report.topTechCapex / report.totalCapex) * 100).toFixed(1)}% del CAPEX total
                    </div>
                    <div class="insight-item">
                        <strong>Eficiencia de Costos:</strong> El costo promedio por MW varía entre $${report.minCapexPerMW.toLocaleString()} y $${report.maxCapexPerMW.toLocaleString()}
                    </div>
                    <div class="insight-item">
                        <strong>Impacto Ambiental:</strong> Potencial de ahorro de ${(report.totalCO2Savings / 1000).toFixed(0)}k tCO₂ en 25 años
                    </div>
                </div>
                
                <div class="summary">
                    <h2>Resumen por País</h2>
                    <table>
                        <thead>
                            <tr>
                                <th>País</th>
                                <th>Proyectos</th>
                                <th>CAPEX Total</th>
                                <th>MW Totales</th>
                                <th>$/MW Promedio</th>
                                <th>% del Portfolio</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${report.countrySummary.map(c => `
                                <tr>
                                    <td><strong>${c.country}</strong></td>
                                    <td>${c.project_count}</td>
                                    <td>$${(c.total_capex / 1000000).toFixed(1)}M</td>
                                    <td>${c.total_mw.toLocaleString()} MW</td>
                                    <td>$${c.avg_capex_per_mw.toLocaleString()}/MW</td>
                                    <td>${((c.total_capex / report.totalCapex) * 100).toFixed(1)}%</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <div class="summary">
                    <h2>Resumen por Tecnología</h2>
                    <table>
                        <thead>
                            <tr>
                                <th>Tecnología</th>
                                <th>Proyectos</th>
                                <th>CAPEX Total</th>
                                <th>MW Totales</th>
                                <th>$/MW Promedio</th>
                                <th>% del Portfolio</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${report.technologySummary.map(t => `
                                <tr>
                                    <td><strong>${t.technology}</strong></td>
                                    <td>${t.project_count}</td>
                                    <td>$${(t.total_capex / 1000000).toFixed(1)}M</td>
                                    <td>${t.total_mw.toLocaleString()} MW</td>
                                    <td>$${t.avg_capex_per_mw.toLocaleString()}/MW</td>
                                    <td>${((t.total_capex / report.totalCapex) * 100).toFixed(1)}%</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div style="text-align: center; margin-top: 40px; color: #666; font-size: 0.9em;">
                    <p>© ${new Date().getFullYear()} Cortex Capital - Análisis Financiero de Portfolio Energético</p>
                    <p>Este reporte es confidencial y está destinado únicamente para uso interno</p>
                </div>
            </body>
            </html>
        `);
        
        showNotification('Reporte financiero generado correctamente', 'success');
        
    } catch (error) {
        console.error('Error generating financial report:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

// Event listeners for filters
document.addEventListener('DOMContentLoaded', function() {
    // Set up filter change listeners
    const filterIds = ['financials-country-filter', 'financials-technology-filter', 'financials-scale-filter', 'financials-search'];
    
    filterIds.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.addEventListener('change', filterFinancialTable);
            element.addEventListener('input', filterFinancialTable);
        }
    });
});