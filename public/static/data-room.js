/**
 * Page 5 - Data Room
 * Listado de documentos con filtros y enlaces directos a Google Drive
 */

let documentsChart = null;
let accessChart = null;

/**
 * Initialize Data Room Page
 */
async function initializeDataRoom() {
    console.log('Initializing Data Room view...');
    
    try {
        showNotification('Cargando data room...', 'info');
        
        // Load all components in parallel
        await Promise.all([
            loadDataRoomStats(),
            loadDocumentsChart(),
            loadAccessChart(),
            loadDocumentsTable(),
            loadDataRoomFilters()
        ]);
        
        showNotification('Data room cargado correctamente', 'success');
        
    } catch (error) {
        console.error('Error initializing Data Room:', error);
        showNotification('Error al cargar data room: ' + error.message, 'error');
    }
}

/**
 * Load data room statistics
 */
async function loadDataRoomStats() {
    try {
        const response = await axios.get('/api/multi-sheets/documents/stats');
        const stats = response.data;
        
        // Update stats cards
        document.getElementById('dataroom-total-documents').textContent = stats.totalDocuments || '0';
        document.getElementById('dataroom-total-projects').textContent = stats.totalProjects || '0';
        document.getElementById('dataroom-document-types').textContent = stats.documentTypes || '0';
        document.getElementById('dataroom-total-size').textContent = stats.totalSize || '0 MB';
        document.getElementById('dataroom-recent-uploads').textContent = stats.recentUploads || '0';
        document.getElementById('dataroom-avg-docs-per-project').textContent = (stats.avgDocsPerProject || 0).toFixed(1);
        
    } catch (error) {
        console.error('Error loading data room stats:', error);
        throw error;
    }
}

/**
 * Load documents distribution chart
 */
async function loadDocumentsChart() {
    try {
        const response = await axios.get('/api/multi-sheets/documents/distribution');
        const data = response.data;
        
        const ctx = document.getElementById('documentsChart');
        if (!ctx) return;
        
        // Destroy existing chart
        if (documentsChart) {
            documentsChart.destroy();
        }
        
        // Prepare data by document type
        const typeGroups = {};
        data.forEach(doc => {
            if (!typeGroups[doc.document_type]) {
                typeGroups[doc.document_type] = 0;
            }
            typeGroups[doc.document_type]++;
        });
        
        const types = Object.keys(typeGroups);
        const counts = Object.values(typeGroups);
        
        // Generate colors
        const colors = [
            'rgba(59, 130, 246, 0.8)',   // Blue
            'rgba(16, 185, 129, 0.8)',   // Green
            'rgba(245, 158, 11, 0.8)',   // Yellow
            'rgba(239, 68, 68, 0.8)',    // Red
            'rgba(139, 92, 246, 0.8)',   // Purple
            'rgba(236, 72, 153, 0.8)',   // Pink
            'rgba(6, 182, 212, 0.8)',    // Cyan
            'rgba(132, 204, 22, 0.8)',   // Lime
            'rgba(251, 146, 60, 0.8)',   // Orange
            'rgba(168, 85, 247, 0.8)'    // Violet
        ];
        
        documentsChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: types,
                datasets: [{
                    label: 'Número de Documentos',
                    data: counts,
                    backgroundColor: colors.slice(0, types.length),
                    borderColor: colors.slice(0, types.length).map(color => color.replace('0.8', '1')),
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
                                const type = context.label;
                                const count = context.parsed.y;
                                const total = counts.reduce((a, b) => a + b, 0);
                                const percentage = ((count / total) * 100).toFixed(1);
                                return [
                                    `Tipo: ${type}`,
                                    `Documentos: ${count}`,
                                    `Porcentaje: ${percentage}%`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: 'Tipo de Documento'
                        },
                        ticks: {
                            maxRotation: 45
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: 'Número de Documentos'
                        },
                        beginAtZero: true
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading documents chart:', error);
        throw error;
    }
}

/**
 * Load access permissions chart
 */
async function loadAccessChart() {
    try {
        const response = await axios.get('/api/multi-sheets/documents/access-stats');
        const data = response.data;
        
        const ctx = document.getElementById('accessChart');
        if (!ctx) return;
        
        // Destroy existing chart
        if (accessChart) {
            accessChart.destroy();
        }
        
        // Prepare access level data
        const accessLevels = ['Public', 'Restricted', 'Private', 'Team Only'];
        const accessCounts = accessLevels.map(level => {
            return data.filter(doc => doc.access_level === level).length;
        });
        
        const accessColors = [
            'rgba(16, 185, 129, 0.8)',   // Green - Public
            'rgba(245, 158, 11, 0.8)',   // Yellow - Restricted
            'rgba(239, 68, 68, 0.8)',    // Red - Private
            'rgba(59, 130, 246, 0.8)'    // Blue - Team Only
        ];
        
        accessChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: accessLevels,
                datasets: [{
                    label: 'Nivel de Acceso',
                    data: accessCounts,
                    backgroundColor: accessColors,
                    borderColor: accessColors.map(color => color.replace('0.8', '1')),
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
                                    const count = accessCounts[index];
                                    const total = accessCounts.reduce((a, b) => a + b, 0);
                                    const percentage = total > 0 ? ((count / total) * 100).toFixed(1) : '0.0';
                                    label.text += ` (${count} docs, ${percentage}%)`;
                                });
                                
                                return labels;
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const level = context.label;
                                const count = context.parsed;
                                const total = accessCounts.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? ((count / total) * 100).toFixed(1) : '0.0';
                                return [
                                    `Nivel: ${level}`,
                                    `Documentos: ${count}`,
                                    `Porcentaje: ${percentage}%`
                                ];
                            }
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading access chart:', error);
        throw error;
    }
}

/**
 * Load documents table with filters
 */
async function loadDocumentsTable() {
    try {
        // Get filter values
        const projectFilter = document.getElementById('dataroom-project-filter')?.value || '';
        const typeFilter = document.getElementById('dataroom-type-filter')?.value || '';
        const accessFilter = document.getElementById('dataroom-access-filter')?.value || '';
        const searchFilter = document.getElementById('dataroom-search')?.value || '';
        
        const params = new URLSearchParams();
        if (projectFilter) params.append('project_id', projectFilter);
        if (typeFilter) params.append('document_type', typeFilter);
        if (accessFilter) params.append('access_level', accessFilter);
        if (searchFilter) params.append('search', searchFilter);
        
        const response = await axios.get(`/api/multi-sheets/documents?${params.toString()}`);
        const documents = response.data;
        
        const tbody = document.getElementById('dataroom-table-body');
        if (!tbody) return;
        
        // Clear existing rows
        tbody.innerHTML = '';
        
        if (documents.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="px-6 py-4 text-center text-gray-500">
                        No hay documentos que coincidan con los filtros seleccionados
                    </td>
                </tr>
            `;
            return;
        }
        
        documents.forEach(document => {
            const row = document.createElement('tr');
            row.className = 'hover:bg-gray-50';
            
            // Access level badge
            const accessColors = {
                'Public': 'bg-green-100 text-green-800',
                'Restricted': 'bg-yellow-100 text-yellow-800',
                'Private': 'bg-red-100 text-red-800',
                'Team Only': 'bg-blue-100 text-blue-800'
            };
            
            const accessBadge = `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${accessColors[document.access_level] || 'bg-gray-100 text-gray-800'}">${document.access_level}</span>`;
            
            // Document type icon
            const typeIcons = {
                'Contract': 'fas fa-file-contract text-blue-600',
                'Financial': 'fas fa-file-invoice-dollar text-green-600',
                'Technical': 'fas fa-file-code text-purple-600',
                'Legal': 'fas fa-balance-scale text-red-600',
                'Environmental': 'fas fa-leaf text-green-600',
                'Report': 'fas fa-file-alt text-gray-600',
                'Certificate': 'fas fa-certificate text-yellow-600',
                'Other': 'fas fa-file text-gray-600'
            };
            
            const typeIcon = typeIcons[document.document_type] || typeIcons['Other'];
            
            // Format file size
            const formatFileSize = (bytes) => {
                if (!bytes) return '-';
                const sizes = ['B', 'KB', 'MB', 'GB'];
                const i = Math.floor(Math.log(bytes) / Math.log(1024));
                return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
            };
            
            // Create Google Drive link (if available)
            const driveLink = document.google_drive_url ? 
                `<a href="${document.google_drive_url}" target="_blank" class="text-cortex-blue hover:underline">
                    <i class="fab fa-google-drive mr-1"></i>
                    Abrir en Drive
                </a>` : 
                `<span class="text-gray-400">
                    <i class="fas fa-link-slash mr-1"></i>
                    No disponible
                </span>`;
            
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    ${document.project_id}
                </td>
                <td class="px-6 py-4 text-sm text-gray-900">
                    <div class="flex items-center">
                        <i class="${typeIcon} mr-2"></i>
                        ${document.document_name}
                    </div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${document.document_type || '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${document.upload_date ? new Date(document.upload_date).toLocaleDateString('es-ES') : '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${formatFileSize(document.file_size)}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${document.version || '1.0'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${accessBadge}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    ${driveLink}
                </td>
            `;
            
            tbody.appendChild(row);
        });
        
    } catch (error) {
        console.error('Error loading documents table:', error);
        throw error;
    }
}

/**
 * Load filter options
 */
async function loadDataRoomFilters() {
    try {
        const response = await axios.get('/api/multi-sheets/documents/filters');
        const filters = response.data;
        
        // Populate project filter
        const projectSelect = document.getElementById('dataroom-project-filter');
        if (projectSelect && filters.projects) {
            projectSelect.innerHTML = '<option value="">Todos los proyectos</option>';
            filters.projects.forEach(project => {
                const option = document.createElement('option');
                option.value = project.project_id;
                option.textContent = `${project.project_id} - ${project.project_name || 'Sin nombre'}`;
                projectSelect.appendChild(option);
            });
        }
        
        // Populate type filter
        const typeSelect = document.getElementById('dataroom-type-filter');
        if (typeSelect && filters.types) {
            typeSelect.innerHTML = '<option value="">Todos los tipos</option>';
            filters.types.forEach(type => {
                const option = document.createElement('option');
                option.value = type;
                option.textContent = type;
                typeSelect.appendChild(option);
            });
        }
        
        // Populate access filter
        const accessSelect = document.getElementById('dataroom-access-filter');
        if (accessSelect && filters.accessLevels) {
            accessSelect.innerHTML = '<option value="">Todos los niveles</option>';
            filters.accessLevels.forEach(level => {
                const option = document.createElement('option');
                option.value = level;
                option.textContent = level;
                accessSelect.appendChild(option);
            });
        }
        
    } catch (error) {
        console.error('Error loading data room filters:', error);
    }
}

/**
 * Apply filters to documents table
 */
function filterDocumentsTable() {
    loadDocumentsTable();
}

/**
 * Export documents data to CSV
 */
async function exportDocumentsData() {
    try {
        showNotification('Preparando exportación de documentos...', 'info');
        
        const response = await axios.get('/api/multi-sheets/documents/export', {
            responseType: 'blob'
        });
        
        // Create download link
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `cortex-documents-${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        
        showNotification('Datos de documentos exportados correctamente', 'success');
        
    } catch (error) {
        console.error('Error exporting documents data:', error);
        showNotification('Error al exportar datos: ' + error.message, 'error');
    }
}

/**
 * Generate data room access report
 */
async function generateDataRoomReport() {
    try {
        showNotification('Generando reporte del data room...', 'info');
        
        const response = await axios.get('/api/multi-sheets/documents/report');
        const report = response.data;
        
        // Create a comprehensive data room report
        const reportWindow = window.open('', '_blank');
        reportWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Reporte del Data Room - Cortex Capital</title>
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
                    .access-badge { padding: 4px 8px; border-radius: 12px; font-size: 0.8em; font-weight: bold; }
                    .access-public { background-color: #d1fae5; color: #065f46; }
                    .access-restricted { background-color: #fef3c7; color: #92400e; }
                    .access-private { background-color: #fecaca; color: #991b1b; }
                    .access-team { background-color: #dbeafe; color: #1e40af; }
                    .insights { background-color: #f0f9ff; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
                    .insights h3 { color: #1e40af; margin-bottom: 10px; }
                    .insight-item { margin-bottom: 10px; padding: 10px; background-color: white; border-radius: 4px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <div class="logo">CORTEX CAPITAL</div>
                    <h1>Reporte del Data Room</h1>
                    <p>Generado el ${new Date().toLocaleDateString('es-ES')} a las ${new Date().toLocaleTimeString('es-ES')}</p>
                </div>
                
                <div class="stats">
                    <div class="stat-card">
                        <div class="stat-value">${report.totalDocuments}</div>
                        <div class="stat-label">Total Documentos</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${report.totalProjects}</div>
                        <div class="stat-label">Proyectos</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${report.documentTypes}</div>
                        <div class="stat-label">Tipos de Documento</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-value">${report.totalSize}</div>
                        <div class="stat-label">Tamaño Total</div>
                    </div>
                </div>

                <div class="insights">
                    <h3><i class="fas fa-lightbulb"></i> Insights del Data Room</h3>
                    <div class="insight-item">
                        <strong>Cobertura de Documentos:</strong> Promedio de ${report.avgDocsPerProject} documentos por proyecto
                    </div>
                    <div class="insight-item">
                        <strong>Tipo Dominante:</strong> ${report.topDocumentType} representa el ${((report.topTypeCount / report.totalDocuments) * 100).toFixed(1)}% de todos los documentos
                    </div>
                    <div class="insight-item">
                        <strong>Nivel de Acceso:</strong> ${report.publicDocsPercentage}% de documentos son públicos, ${report.restrictedDocsPercentage}% restringidos
                    </div>
                    <div class="insight-item">
                        <strong>Actividad Reciente:</strong> ${report.recentUploads} documentos subidos en los últimos 30 días
                    </div>
                </div>
                
                <div class="summary">
                    <h2>Distribución por Proyecto</h2>
                    <table>
                        <thead>
                            <tr>
                                <th>Proyecto</th>
                                <th>Documentos</th>
                                <th>Tipos</th>
                                <th>Tamaño Total</th>
                                <th>Último Documento</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${report.projectSummary.map(p => `
                                <tr>
                                    <td><strong>${p.project_id}</strong></td>
                                    <td>${p.document_count}</td>
                                    <td>${p.unique_types}</td>
                                    <td>${p.total_size}</td>
                                    <td>${p.last_upload ? new Date(p.last_upload).toLocaleDateString('es-ES') : 'N/A'}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <div class="summary">
                    <h2>Distribución por Tipo de Documento</h2>
                    <table>
                        <thead>
                            <tr>
                                <th>Tipo</th>
                                <th>Cantidad</th>
                                <th>% del Total</th>
                                <th>Tamaño Promedio</th>
                                <th>Nivel de Acceso Común</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${report.typeSummary.map(t => `
                                <tr>
                                    <td><strong>${t.document_type}</strong></td>
                                    <td>${t.count}</td>
                                    <td>${((t.count / report.totalDocuments) * 100).toFixed(1)}%</td>
                                    <td>${t.avg_size}</td>
                                    <td><span class="access-badge access-${t.common_access_level.toLowerCase().replace(' ', '')}">${t.common_access_level}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <div class="summary">
                    <h2>Control de Acceso</h2>
                    <table>
                        <thead>
                            <tr>
                                <th>Nivel de Acceso</th>
                                <th>Documentos</th>
                                <th>% del Total</th>
                                <th>Tipos Comunes</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${report.accessSummary.map(a => `
                                <tr>
                                    <td><span class="access-badge access-${a.access_level.toLowerCase().replace(' ', '')}">${a.access_level}</span></td>
                                    <td>${a.count}</td>
                                    <td>${((a.count / report.totalDocuments) * 100).toFixed(1)}%</td>
                                    <td>${a.common_types.join(', ')}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div style="text-align: center; margin-top: 40px; color: #666; font-size: 0.9em;">
                    <p>© ${new Date().getFullYear()} Cortex Capital - Reporte del Data Room</p>
                    <p>Este reporte es confidencial y está destinado únicamente para uso interno</p>
                    <p>Para acceder a los documentos, utilice los enlaces directos a Google Drive en la plataforma</p>
                </div>
            </body>
            </html>
        `);
        
        showNotification('Reporte del data room generado correctamente', 'success');
        
    } catch (error) {
        console.error('Error generating data room report:', error);
        showNotification('Error al generar reporte: ' + error.message, 'error');
    }
}

/**
 * Bulk update document access levels
 */
async function bulkUpdateAccess() {
    try {
        const selectedRows = Array.from(document.querySelectorAll('#dataroom-table-body input[type="checkbox"]:checked'));
        
        if (selectedRows.length === 0) {
            showNotification('Selecciona al menos un documento para actualizar', 'warning');
            return;
        }
        
        const newAccessLevel = prompt('Ingresa el nuevo nivel de acceso (Public/Restricted/Private/Team Only):');
        
        if (!newAccessLevel) return;
        
        const documentIds = selectedRows.map(row => row.value);
        
        const response = await axios.post('/api/multi-sheets/documents/bulk-update-access', {
            documentIds,
            accessLevel: newAccessLevel
        });
        
        if (response.data.success) {
            showNotification(`Nivel de acceso actualizado para ${documentIds.length} documentos`, 'success');
            loadDocumentsTable(); // Reload table
        }
        
    } catch (error) {
        console.error('Error updating access levels:', error);
        showNotification('Error al actualizar niveles de acceso: ' + error.message, 'error');
    }
}

// Event listeners for filters
document.addEventListener('DOMContentLoaded', function() {
    // Set up filter change listeners
    const filterIds = ['dataroom-project-filter', 'dataroom-type-filter', 'dataroom-access-filter', 'dataroom-search'];
    
    filterIds.forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.addEventListener('change', filterDocumentsTable);
            element.addEventListener('input', filterDocumentsTable);
        }
    });
});