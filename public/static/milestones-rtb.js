/**
 * Page 3 - Milestones & RTB
 * Gantt chart y heatmap de hitos por proyecto
 */

let milestonesChart = null;
let rtbHeatmapChart = null;
let ganttChart = null;

/**
 * Initialize Milestones & RTB Page
 */
async function initializeMilestonesRTB() {
    console.log('Initializing Milestones & RTB view...');
    
    try {
        showNotification('Cargando vista de hitos y RTB...', 'info');
        
        // Load all components in parallel
        await Promise.all([
            loadMilestonesStats(),
            loadRTBHeatmap(),
            loadGanttChart(),
            loadMilestonesTable(),
            loadMilestonesFilters()
        ]);
        
        showNotification('Vista de hitos y RTB cargada correctamente', 'success');
        
    } catch (error) {
        console.error('Error initializing Milestones & RTB:', error);
        showNotification('Error al cargar vista de hitos: ' + error.message, 'error');
    }
}

/**
 * Load milestones statistics
 */
async function loadMilestonesStats() {
    try {
        const response = await axios.get('/api/multi-sheets/milestones/stats');
        const stats = response.data;
        
        // Update stats cards
        document.getElementById('milestones-total-projects').textContent = stats.totalProjects || '0';
        document.getElementById('milestones-total-milestones').textContent = stats.totalMilestones || '0';
        document.getElementById('milestones-completed').textContent = stats.completed || '0';
        document.getElementById('milestones-overdue').textContent = stats.overdue || '0';
        document.getElementById('milestones-upcoming').textContent = stats.upcoming || '0';
        document.getElementById('milestones-avg-completion').textContent = (stats.avgCompletion || 0).toFixed(1) + '%';
        
    } catch (error) {
        console.error('Error loading milestones stats:', error);
        throw error;
    }
}

/**
 * Load RTB Heatmap
 */
async function loadRTBHeatmap() {
    try {
        const response = await axios.get('/api/multi-sheets/milestones/rtb-heatmap');
        const data = response.data;
        
        const ctx = document.getElementById('rtbHeatmapChart');
        if (!ctx) return;
        
        // Destroy existing chart
        if (rtbHeatmapChart) {
            rtbHeatmapChart.destroy();
        }
        
        // Prepare heatmap data
        const countries = [...new Set(data.map(item => item.country))];
        const months = [...new Set(data.map(item => item.month))].sort();
        
        const heatmapData = [];
        countries.forEach((country, countryIndex) => {
            months.forEach((month, monthIndex) => {
                const item = data.find(d => d.country === country && d.month === month);
                if (item) {
                    heatmapData.push({
                        x: monthIndex,
                        y: countryIndex,
                        v: item.avgRTBDays
                    });
                }
            });
        });
        
        // Color mapping for RTB days
        const getColorForRTBDays = (days) => {
            if (days <= 90) return 'rgba(34, 197, 94, 0.8)'; // Green
            if (days <= 180) return 'rgba(251, 191, 36, 0.8)'; // Yellow
            return 'rgba(239, 68, 68, 0.8)'; // Red
        };
        
        rtbHeatmapChart = new Chart(ctx, {
            type: 'scatter',
            data: {
                datasets: [{
                    label: 'RTB Promedio (días)',
                    data: heatmapData,
                    backgroundColor: (context) => {
                        const value = context.parsed.v;
                        return getColorForRTBDays(value);
                    },
                    pointRadius: 20,
                    pointHoverRadius: 25
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                aspectRatio: 2,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            title: () => '',
                            label: (context) => {
                                const country = countries[context.parsed.y];
                                const month = months[context.parsed.x];
                                const days = context.parsed.v;
                                return `${country} - ${month}: ${days} días RTB`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        type: 'linear',
                        position: 'bottom',
                        min: -0.5,
                        max: months.length - 0.5,
                        ticks: {
                            stepSize: 1,
                            callback: (value) => months[value] || ''
                        },
                        title: {
                            display: true,
                            text: 'Mes'
                        }
                    },
                    y: {
                        type: 'linear',
                        min: -0.5,
                        max: countries.length - 0.5,
                        ticks: {
                            stepSize: 1,
                            callback: (value) => countries[value] || ''
                        },
                        title: {
                            display: true,
                            text: 'País'
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading RTB heatmap:', error);
        throw error;
    }
}

/**
 * Load Gantt Chart
 */
async function loadGanttChart() {
    try {
        const response = await axios.get('/api/multi-sheets/milestones/gantt');
        const data = response.data;
        
        const ctx = document.getElementById('ganttChart');
        if (!ctx) return;
        
        // Destroy existing chart
        if (ganttChart) {
            ganttChart.destroy();
        }
        
        // Group milestones by project
        const projectGroups = {};
        data.forEach(milestone => {
            if (!projectGroups[milestone.project_id]) {
                projectGroups[milestone.project_id] = [];
            }
            projectGroups[milestone.project_id].push(milestone);
        });
        
        const datasets = [];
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
        
        Object.keys(projectGroups).slice(0, 10).forEach((projectId, index) => {
            const milestones = projectGroups[projectId];
            const projectName = milestones[0].project_name || `Proyecto ${projectId}`;
            
            const ganttData = milestones.map(milestone => {
                const startDate = new Date(milestone.planned_date);
                const endDate = milestone.actual_date ? 
                    new Date(milestone.actual_date) : 
                    new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000); // +30 days
                
                return {
                    x: startDate,
                    y: index,
                    width: endDate - startDate,
                    milestone_name: milestone.milestone_name,
                    status: milestone.status,
                    planned_date: milestone.planned_date,
                    actual_date: milestone.actual_date
                };
            });
            
            datasets.push({
                label: projectName,
                data: ganttData,
                backgroundColor: colors[index % colors.length],
                borderColor: colors[index % colors.length].replace('0.8', '1'),
                borderWidth: 2
            });
        });
        
        ganttChart = new Chart(ctx, {
            type: 'bar',
            data: { datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                aspectRatio: 0.5,
                indexAxis: 'y',
                plugins: {
                    legend: {
                        display: true,
                        position: 'right'
                    },
                    tooltip: {
                        callbacks: {
                            title: (context) => {
                                const point = context[0];
                                return point.dataset.label;
                            },
                            label: (context) => {
                                const milestone = context.raw;
                                return [
                                    `Hito: ${milestone.milestone_name}`,
                                    `Estado: ${milestone.status}`,
                                    `Planificado: ${milestone.planned_date}`,
                                    milestone.actual_date ? `Real: ${milestone.actual_date}` : 'Pendiente'
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        type: 'time',
                        time: {
                            unit: 'month',
                            displayFormats: {
                                month: 'MMM yyyy'
                            }
                        },
                        title: {
                            display: true,
                            text: 'Cronograma'
                        }
                    },
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Proyectos'
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading Gantt chart:', error);
        // Create simple fallback chart
        const ctx = document.getElementById('ganttChart');
        if (ctx && !ganttChart) {
            ganttChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['Proyecto 1', 'Proyecto 2', 'Proyecto 3'],
                    datasets: [{
                        label: 'Hitos Completados',
                        data: [75, 60, 90],
                        backgroundColor: 'rgba(59, 130, 246, 0.8)'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    aspectRatio: 0.5,
                    plugins: {
                        title: {
                            display: true,
                            text: 'Vista simplificada (datos no disponibles)'
                        }
                    }
                }
            });
        }
    }
}

/**
 * Load milestones table with filters
 */
async function loadMilestonesTable() {
    try {
        // Get filter values
        const projectFilter = document.getElementById('milestones-project-filter')?.value || '';
        const statusFilter = document.getElementById('milestones-status-filter')?.value || '';
        const typeFilter = document.getElementById('milestones-type-filter')?.value || '';
        const searchFilter = document.getElementById('milestones-search')?.value || '';
        
        const params = new URLSearchParams();
        if (projectFilter) params.append('project_id', projectFilter);
        if (statusFilter) params.append('status', statusFilter);
        if (typeFilter) params.append('type', typeFilter);
        if (searchFilter) params.append('search', searchFilter);
        
        const response = await axios.get(`/api/multi-sheets/milestones?${params.toString()}`);
        const milestones = response.data;
        
        const tbody = document.getElementById('milestones-table-body');
        if (!tbody) return;
        
        // Clear existing rows
        tbody.innerHTML = '';
        
        if (milestones.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="px-6 py-4 text-center text-gray-500">
                        No hay hitos que coincidan con los filtros seleccionados
                    </td>
                </tr>
            `;
            return;
        }
        
        milestones.forEach(milestone => {
            const row = document.createElement('tr');
            row.className = 'hover:bg-gray-50';
            
            // Calculate RTB status
            const rtbDays = milestone.rtb_days || 0;
            let rtbBadge = '';
            if (rtbDays <= 90) {
                rtbBadge = '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Verde</span>';
            } else if (rtbDays <= 180) {
                rtbBadge = '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Amarillo</span>';
            } else {
                rtbBadge = '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Rojo</span>';
            }
            
            // Status badge
            const statusColors = {
                'Completado': 'bg-green-100 text-green-800',
                'En progreso': 'bg-blue-100 text-blue-800',
                'Pendiente': 'bg-gray-100 text-gray-800',
                'Atrasado': 'bg-red-100 text-red-800'
            };
            
            const statusBadge = `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[milestone.status] || 'bg-gray-100 text-gray-800'}">${milestone.status}</span>`;
            
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    ${milestone.project_id}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${milestone.project_name || '-'}
                </td>
                <td class="px-6 py-4 text-sm text-gray-900">
                    ${milestone.milestone_name}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${milestone.milestone_type || '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${milestone.planned_date ? new Date(milestone.planned_date).toLocaleDateString('es-ES') : '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${milestone.actual_date ? new Date(milestone.actual_date).toLocaleDateString('es-ES') : '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${statusBadge}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${rtbBadge}
                </td>
            `;
            
            tbody.appendChild(row);
        });
        
    } catch (error) {
        console.error('Error loading milestones table:', error);
        throw error;
    }
}

/**
 * Load filter options
 */
async function loadMilestonesFilters() {
    try {
        const response = await axios.get('/api/multi-sheets/milestones/filters');
        const filters = response.data;
        
        // Populate project filter
        const projectSelect = document.getElementById('milestones-project-filter');
        if (projectSelect && filters.projects) {
            projectSelect.innerHTML = '<option value="">Todos los proyectos</option>';
            filters.projects.forEach(project => {
                const option = document.createElement('option');
                option.value = project.project_id;
                option.textContent = `${project.project_id} - ${project.project_name || 'Sin nombre'}`;
                projectSelect.appendChild(option);
            });
        }
        
        // Populate status filter
        const statusSelect = document.getElementById('milestones-status-filter');
        if (statusSelect && filters.statuses) {
            statusSelect.innerHTML = '<option value="">Todos los estados</option>';
            filters.statuses.forEach(status => {
                const option = document.createElement('option');
                option.value = status;
                option.textContent = status;
                statusSelect.appendChild(option);
            });
        }
        
        // Populate type filter
        const typeSelect = document.getElementById('milestones-type-filter');
        if (typeSelect && filters.types) {
            typeSelect.innerHTML = '<option value="">Todos los tipos</option>';
            filters.types.forEach(type => {
                const option = document.createElement('option');
                option.value = type;
                option.textContent = type;
                typeSelect.appendChild(option);
            });
        }
        
    } catch (error) {
        console.error('Error loading milestones filters:', error);
    }
}

/**
 * Apply filters to milestones table
 */
function filterMilestonesTable() {
    loadMilestonesTable();
}

/**
 * Export milestones data to CSV
 */
async function exportMilestonesData() {
    try {
        showNotification('Preparando exportación de hitos...', 'info');
        
        const response = await axios.get('/api/multi-sheets/milestones/export', {
            responseType: 'blob'
        });
        
        // Create download link
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `cortex-milestones-${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        
        showNotification('Datos de hitos exportados correctamente', 'success');
        
    } catch (error) {
        console.error('Error exporting milestones data:', error);
        showNotification('Error al exportar datos: ' + error.message, 'error');
    }
}

/**
 * Generate milestones report
 */
async function generateMilestonesReport() {
    try {
        showNotification('Generando reporte de hitos...', 'info');
        
        const response = await axios.get('/api/multi-sheets/milestones/report');
        const report = response.data;
        
        // Create a simple report modal or new window
        const reportWindow = window.open('', '_blank');
        reportWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Reporte de Hitos - Cortex Capital</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    .header { text-align: center; margin-bottom: 30px; }
                    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
                    .stat-card { padding: 20px; border: 1px solid #ddd; border-radius: 8px; text-align: center; }
                    .stat-value { font-size: 2em; font-weight: bold; color: #3b82f6; }
                    .stat-label { color: #666; margin-top: 5px; }
                    table { width: 100%; border-collapse: collapse; }
                    th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
                    th { background-color: #f8f9fa; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>Reporte de Hitos - Cortex Capital</h1>
                    <p>Generado el ${new Date().toLocaleDateString('es-ES')}</p>
                </div>
                
                <div class="stats">
                    <div class="stat-card">
                        <div class="stat-value">${report.totalMilestones}</div>
                        <div class="stat-label">Total Hitos</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${report.completed}</div>
                        <div class="stat-label">Completados</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${report.overdue}</div>
                        <div class="stat-label">Atrasados</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${report.avgCompletion.toFixed(1)}%</div>
                        <div class="stat-label">% Completado</div>
                    </div>
                </div>
                
                <h2>Resumen por Proyecto</h2>
                <table>
                    <thead>
                        <tr>
                            <th>Proyecto</th>
                            <th>Total Hitos</th>
                            <th>Completados</th>
                            <th>% Completado</th>
                            <th>RTB Promedio</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${report.projectSummary.map(p => `
                            <tr>
                                <td>${p.project_id}</td>
                                <td>${p.total_milestones}</td>
                                <td>${p.completed}</td>
                                <td>${p.completion_rate.toFixed(1)}%</td>
                                <td>${p.avg_rtb_days} días</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </body>
            </html>
        `);
        
        showNotification('Reporte generado correctamente', 'success');
        
    } catch (error) {
        console.error('Error generating milestones report:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

// Event listeners for filters
document.addEventListener('DOMContentLoaded', function() {
    // Set up filter change listeners
    const filterIds = ['milestones-project-filter', 'milestones-status-filter', 'milestones-type-filter', 'milestones-search'];
    
    filterIds.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.addEventListener('change', filterMilestonesTable);
            element.addEventListener('input', filterMilestonesTable);
        }
    });
});