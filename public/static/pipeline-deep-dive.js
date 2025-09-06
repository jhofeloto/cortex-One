// Página 2 - Pipeline Deep Dive
// Tabla maestra por Project_ID + Bubble Chart MW vs $/MW + Waterfall CAPEX

let pipelineCharts = {};
let pipelineDeepDiveData = [];
let filteredData = [];

// Inicializar Pipeline Deep Dive
async function initializePipelineDeepDive() {
    console.log('Initializing Pipeline Deep Dive...');
    
    await Promise.all([
        loadPipelineTable(),
        loadBubbleChart(),
        loadWaterfallChart()
    ]);
    
    setupPipelineFilters();
    console.log('Pipeline Deep Dive initialized');
}

// Cargar tabla maestra del pipeline
async function loadPipelineTable() {
    try {
        const response = await axios.get('/api/pipeline/deep-dive');
        pipelineDeepDiveData = response.data;
        filteredData = [...pipelineDeepDiveData];
        
        renderPipelineTable(filteredData);
        updatePipelineStats();
        
    } catch (error) {
        console.error('Error loading pipeline table:', error);
        showError('Error cargando datos del pipeline');
    }
}

// Renderizar tabla del pipeline
function renderPipelineTable(data) {
    const tbody = document.getElementById('pipeline-table-body');
    tbody.innerHTML = '';
    
    if (!data || data.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="10" class="px-6 py-4 text-center text-gray-500">
                    No hay datos disponibles
                </td>
            </tr>
        `;
        return;
    }
    
    data.forEach(project => {
        const row = document.createElement('tr');
        row.className = 'hover:bg-gray-50';
        
        // Determinar color del semáforo RTB
        const rtbColor = project.rtb_status_color || 'gray';
        const rtbColorClass = {
            'green': 'bg-green-500',
            'amber': 'bg-yellow-500', 
            'red': 'bg-red-500',
            'gray': 'bg-gray-400'
        }[rtbColor];
        
        // Determinar badge de riesgo
        const riskBadge = getRiskBadge(project.risk_category);
        
        row.innerHTML = `
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                ${project.project_id || '-'}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                <div class="font-medium">${project.project_name || '-'}</div>
                <div class="text-xs text-gray-500">${project.technology || '-'} • ${project.country || '-'}</div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${(project.mw_capacity || 0).toFixed(1)} MW
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                $${((project.capex_usd || 0) / 1000000).toFixed(1)}M
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                $${(project.capex_per_mw || 0).toLocaleString()}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                $${(project.capex_per_tco2 || 0).toFixed(0)}
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadge(project.status_en).class}">
                    ${project.status_en || '-'}
                </span>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                <div class="flex items-center">
                    <div class="w-3 h-3 rounded-full ${rtbColorClass} mr-2"></div>
                    <span>${project.rtb_days_from_today > 0 ? '+' : ''}${project.rtb_days_from_today || 0}d</span>
                </div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${project.scale_per_project || '-'}
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                ${riskBadge}
            </td>
        `;
        
        tbody.appendChild(row);
    });
}

// Cargar Bubble Chart
async function loadBubbleChart() {
    try {
        const ctx = document.getElementById('bubbleChart').getContext('2d');
        
        if (pipelineCharts.bubble) {
            pipelineCharts.bubble.destroy();
        }
        
        // Preparar datos para bubble chart
        const bubbleData = filteredData.map(project => ({
            x: project.mw_capacity || 0,
            y: project.capex_per_mw || 0,
            r: Math.sqrt((project.co2_savings_25y || 0) / 100000) + 5, // Tamaño basado en CO₂
            project: project
        })).filter(d => d.x > 0 && d.y > 0);
        
        // Colores por fase
        const phaseColors = {
            'Pipeline': '#3B82F6',
            'Development': '#10B981', 
            'RTB': '#F59E0B',
            'Construction': '#EF4444',
            'Operational': '#6B7280'
        };
        
        // Agrupar por fase
        const phases = ['Pipeline', 'Development', 'RTB', 'Construction', 'Operational'];
        const datasets = phases.map(phase => ({
            label: phase,
            data: bubbleData.filter(d => d.project.status_en === phase),
            backgroundColor: phaseColors[phase] + '80',
            borderColor: phaseColors[phase],
            borderWidth: 2
        })).filter(dataset => dataset.data.length > 0);
        
        pipelineCharts.bubble = new Chart(ctx, {
            type: 'bubble',
            data: { datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'MW (X) vs $/MW (Y) - Tamaño = CO₂ 25 años',
                        font: { size: 16, weight: 'bold' }
                    },
                    legend: {
                        position: 'top'
                    },
                    tooltip: {
                        callbacks: {
                            title: function(context) {
                                const point = context[0];
                                return point.raw.project.project_name;
                            },
                            label: function(context) {
                                const project = context.raw.project;
                                return [
                                    `MW: ${project.mw_capacity?.toFixed(1)}`,
                                    `$/MW: $${project.capex_per_mw?.toLocaleString()}`,
                                    `CO₂ 25y: ${((project.co2_savings_25y || 0) / 1000000).toFixed(1)}M tCO₂`,
                                    `País: ${project.country}`,
                                    `Estado: ${project.status_en}`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        type: 'logarithmic',
                        display: true,
                        title: {
                            display: true,
                            text: 'Capacidad (MW) - Escala Log'
                        }
                    },
                    y: {
                        type: 'logarithmic',
                        display: true,
                        title: {
                            display: true,
                            text: '$/MW - Escala Log'
                        },
                        ticks: {
                            callback: function(value) {
                                return '$' + value.toLocaleString();
                            }
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading bubble chart:', error);
    }
}

// Cargar Waterfall Chart (CAPEX por fase)
async function loadWaterfallChart() {
    try {
        const ctx = document.getElementById('waterfallChart').getContext('2d');
        
        if (pipelineCharts.waterfall) {
            pipelineCharts.waterfall.destroy();
        }
        
        // Calcular CAPEX por fase
        const phaseData = {};
        filteredData.forEach(project => {
            const phase = project.status_en || 'Unknown';
            if (!phaseData[phase]) {
                phaseData[phase] = { capex: 0, count: 0 };
            }
            phaseData[phase].capex += project.capex_usd || 0;
            phaseData[phase].count += 1;
        });
        
        const phases = Object.keys(phaseData);
        const capexValues = phases.map(phase => phaseData[phase].capex / 1000000); // En millones
        
        pipelineCharts.waterfall = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: phases,
                datasets: [{
                    label: 'CAPEX por Fase (Millones USD)',
                    data: capexValues,
                    backgroundColor: [
                        '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#6B7280'
                    ],
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'CAPEX por Fase del Pipeline',
                        font: { size: 16, weight: 'bold' }
                    },
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const phase = context.label;
                                const capex = context.parsed.y;
                                const count = phaseData[phase]?.count || 0;
                                return [
                                    `CAPEX: $${capex.toFixed(0)}M`,
                                    `Proyectos: ${count}`,
                                    `Promedio: $${(capex / count).toFixed(1)}M por proyecto`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return '$' + value.toFixed(0) + 'M';
                            }
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading waterfall chart:', error);
    }
}

// Configurar filtros del pipeline
function setupPipelineFilters() {
    const countryFilter = document.getElementById('pipeline-country-filter');
    const technologyFilter = document.getElementById('pipeline-technology-filter');
    const statusFilter = document.getElementById('pipeline-status-filter');
    const searchInput = document.getElementById('pipeline-search');
    
    // Poblar filtros con datos únicos
    const countries = [...new Set(pipelineDeepDiveData.map(p => p.country).filter(Boolean))].sort();
    const technologies = [...new Set(pipelineDeepDiveData.map(p => p.technology).filter(Boolean))].sort();
    const statuses = [...new Set(pipelineDeepDiveData.map(p => p.status_en).filter(Boolean))].sort();
    
    populateSelect(countryFilter, countries);
    populateSelect(technologyFilter, technologies);
    populateSelect(statusFilter, statuses);
    
    // Event listeners para filtros
    [countryFilter, technologyFilter, statusFilter, searchInput].forEach(element => {
        element.addEventListener('change', applyPipelineFilters);
        element.addEventListener('input', applyPipelineFilters);
    });
}

// Aplicar filtros del pipeline
function applyPipelineFilters() {
    const countryFilter = document.getElementById('pipeline-country-filter')?.value;
    const technologyFilter = document.getElementById('pipeline-technology-filter')?.value;
    const statusFilter = document.getElementById('pipeline-status-filter')?.value;
    const searchTerm = document.getElementById('pipeline-search')?.value?.toLowerCase();
    
    filteredData = pipelineDeepDiveData.filter(project => {
        const matchesCountry = !countryFilter || project.country === countryFilter;
        const matchesTechnology = !technologyFilter || project.technology === technologyFilter;
        const matchesStatus = !statusFilter || project.status_en === statusFilter;
        const matchesSearch = !searchTerm || 
            (project.project_name?.toLowerCase().includes(searchTerm)) ||
            (project.project_id?.toLowerCase().includes(searchTerm));
            
        return matchesCountry && matchesTechnology && matchesStatus && matchesSearch;
    });
    
    renderPipelineTable(filteredData);
    updatePipelineStats();
    loadBubbleChart();
    loadWaterfallChart();
}

// Actualizar estadísticas del pipeline
function updatePipelineStats() {
    const totalProjects = filteredData.length;
    const totalCapex = filteredData.reduce((sum, p) => sum + (p.capex_usd || 0), 0);
    const totalMW = filteredData.reduce((sum, p) => sum + (p.mw_capacity || 0), 0);
    const avgCapexPerMW = totalMW > 0 ? totalCapex / totalMW : 0;
    
    document.getElementById('pipeline-total-projects').textContent = totalProjects;
    document.getElementById('pipeline-total-capex').textContent = 
        '$' + (totalCapex / 1000000).toFixed(0) + 'M';
    document.getElementById('pipeline-total-mw').textContent = 
        totalMW.toFixed(0) + ' MW';
    document.getElementById('pipeline-avg-capex-per-mw').textContent = 
        '$' + avgCapexPerMW.toFixed(0);
}

// Funciones auxiliares
function populateSelect(selectElement, options) {
    if (!selectElement) return;
    
    // Limpiar opciones existentes (excepto la primera)
    while (selectElement.children.length > 1) {
        selectElement.removeChild(selectElement.lastChild);
    }
    
    options.forEach(option => {
        const optionElement = document.createElement('option');
        optionElement.value = option;
        optionElement.textContent = option;
        selectElement.appendChild(optionElement);
    });
}

function getStatusBadge(status) {
    const badges = {
        'Pipeline': { class: 'bg-blue-100 text-blue-800' },
        'Development': { class: 'bg-green-100 text-green-800' },
        'RTB': { class: 'bg-yellow-100 text-yellow-800' },
        'Construction': { class: 'bg-red-100 text-red-800' },
        'Operational': { class: 'bg-gray-100 text-gray-800' }
    };
    return badges[status] || { class: 'bg-gray-100 text-gray-800' };
}

function getRiskBadge(riskCategory) {
    const badges = {
        'low': '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Bajo</span>',
        'medium': '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Medio</span>',
        'high': '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Alto</span>',
        'critical': '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Crítico</span>'
    };
    return badges[riskCategory] || badges['medium'];
}

// Exportar datos del pipeline
function exportPipelineData() {
    const csvContent = generateCSV(filteredData);
    downloadCSV(csvContent, 'pipeline-deep-dive.csv');
}

function generateCSV(data) {
    const headers = [
        'Project_ID', 'Project_Name', 'Technology', 'Country', 'MW_Capacity',
        'CAPEX_USD', 'CAPEX_per_MW', 'CAPEX_per_tCO2', 'Status', 'RTB_Days',
        'Scale', 'Risk_Category'
    ];
    
    const rows = data.map(project => [
        project.project_id || '',
        project.project_name || '',
        project.technology || '',
        project.country || '',
        project.mw_capacity || 0,
        project.capex_usd || 0,
        project.capex_per_mw || 0,
        project.capex_per_tco2 || 0,
        project.status_en || '',
        project.rtb_days_from_today || 0,
        project.scale_per_project || '',
        project.risk_category || ''
    ]);
    
    return [headers, ...rows].map(row => row.join(',')).join('\n');
}

function downloadCSV(content, filename) {
    const blob = new Blob([content], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

// Hacer funciones globalmente disponibles
window.initializePipelineDeepDive = initializePipelineDeepDive;
window.applyPipelineFilters = applyPipelineFilters;
window.exportPipelineData = exportPipelineData;