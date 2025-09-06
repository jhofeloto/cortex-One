/**
 * Sistema de Diagnóstico y Monitoreo de la Aplicación
 * Cortex Energy Investment Management
 */

let diagnosticsData = {
    lastCheck: null,
    endpoints: [],
    database: [],
    frontend: [],
    errors: [],
    performance: []
};

/**
 * Ejecutar diagnóstico completo de la aplicación
 */
async function runFullDiagnostics() {
    console.log('🔍 Iniciando diagnóstico completo...');
    
    const startTime = Date.now();
    
    try {
        // Mostrar modal de diagnóstico
        showDiagnosticsModal();
        
        // Limpiar datos anteriores
        diagnosticsData = {
            lastCheck: new Date(),
            endpoints: [],
            database: [],
            frontend: [],
            errors: [],
            performance: []
        };
        
        // Ejecutar todas las pruebas en paralelo
        await Promise.all([
            checkEndpointsHealth(),
            checkDatabaseHealth(),
            checkFrontendHealth(),
            checkPerformance()
        ]);
        
        const endTime = Date.now();
        diagnosticsData.performance.push({
            test: 'Diagnóstico completo',
            duration: endTime - startTime,
            status: 'success'
        });
        
        // Mostrar resultados
        displayDiagnosticResults();
        
        console.log('✅ Diagnóstico completado');
        
    } catch (error) {
        console.error('❌ Error en diagnóstico:', error);
        diagnosticsData.errors.push({
            type: 'diagnostic_error',
            message: error.message,
            timestamp: new Date()
        });
        displayDiagnosticResults();
    }
}

/**
 * Verificar salud de endpoints API
 */
async function checkEndpointsHealth() {
    const endpoints = [
        // Endpoints básicos
        { url: '/api/projects', name: 'Proyectos básicos', critical: true },
        { url: '/api/dashboard', name: 'Dashboard básico', critical: true },
        
        // Endpoints Executive View
        { url: '/api/multi-sheets/executive/stats', name: 'Executive Stats', critical: true },
        { url: '/api/multi-sheets/executive/deal-funnel', name: 'Deal Funnel', critical: true },
        { url: '/api/multi-sheets/executive/top-deals', name: 'Top Deals', critical: true },
        
        // Endpoints Pipeline Deep Dive
        { url: '/api/multi-sheets/pipeline/stats', name: 'Pipeline Stats', critical: true },
        { url: '/api/multi-sheets/pipeline', name: 'Pipeline Data', critical: true },
        
        // Endpoints Milestones & RTB
        { url: '/api/multi-sheets/milestones/stats', name: 'Milestones Stats', critical: true },
        { url: '/api/multi-sheets/milestones', name: 'Milestones Data', critical: false },
        
        // Endpoints Financials
        { url: '/api/multi-sheets/financials/stats', name: 'Financials Stats', critical: true },
        { url: '/api/multi-sheets/financials', name: 'Financials Data', critical: true },
        
        // Endpoints Data Room
        { url: '/api/multi-sheets/documents/stats', name: 'Documents Stats', critical: true },
        { url: '/api/multi-sheets/documents', name: 'Documents Data', critical: false },
        
        // Endpoints de configuración
        { url: '/api/multi-sheets/sync', name: 'Multi-sheets Sync', critical: false }
    ];
    
    for (const endpoint of endpoints) {
        const startTime = Date.now();
        
        try {
            const response = await axios.get(endpoint.url, { 
                timeout: 5000,
                validateStatus: (status) => status < 500 // Accept 4xx as non-error
            });
            
            const endTime = Date.now();
            const duration = endTime - startTime;
            
            diagnosticsData.endpoints.push({
                url: endpoint.url,
                name: endpoint.name,
                status: response.status < 400 ? 'success' : 'warning',
                statusCode: response.status,
                responseTime: duration,
                critical: endpoint.critical,
                dataSize: JSON.stringify(response.data).length,
                timestamp: new Date()
            });
            
        } catch (error) {
            diagnosticsData.endpoints.push({
                url: endpoint.url,
                name: endpoint.name,
                status: 'error',
                statusCode: error.response?.status || 0,
                responseTime: Date.now() - startTime,
                critical: endpoint.critical,
                error: error.message,
                timestamp: new Date()
            });
            
            diagnosticsData.errors.push({
                type: 'endpoint_error',
                endpoint: endpoint.url,
                message: error.message,
                critical: endpoint.critical,
                timestamp: new Date()
            });
        }
    }
}

/**
 * Verificar salud de la base de datos
 */
async function checkDatabaseHealth() {
    const tables = [
        'projects', 'companies', 'investments', 'financial_metrics',
        'projects_pipeline_extended', 'financials_data', 'key_milestones', 'document_registry'
    ];
    
    for (const table of tables) {
        try {
            const response = await axios.get(`/api/debug/table-count?table=${table}`, { 
                timeout: 3000 
            });
            
            diagnosticsData.database.push({
                table: table,
                status: 'success',
                count: response.data.count || 0,
                timestamp: new Date()
            });
            
        } catch (error) {
            diagnosticsData.database.push({
                table: table,
                status: 'error',
                error: error.message,
                timestamp: new Date()
            });
            
            diagnosticsData.errors.push({
                type: 'database_error',
                table: table,
                message: error.message,
                timestamp: new Date()
            });
        }
    }
}

/**
 * Verificar salud del frontend
 */
async function checkFrontendHealth() {
    const checks = [];
    
    // Verificar si Chart.js está cargado
    checks.push({
        name: 'Chart.js Library',
        status: typeof Chart !== 'undefined' ? 'success' : 'error',
        message: typeof Chart !== 'undefined' ? 'Loaded' : 'Not loaded'
    });
    
    // Verificar si axios está cargado
    checks.push({
        name: 'Axios Library',
        status: typeof axios !== 'undefined' ? 'success' : 'error',
        message: typeof axios !== 'undefined' ? 'Loaded' : 'Not loaded'
    });
    
    // Verificar funciones principales
    const functions = [
        'initializeExecutiveView',
        'initializePipelineDeepDive', 
        'initializeMilestonesRTB',
        'initializeFinancials',
        'initializeDataRoom',
        'showSection'
    ];
    
    functions.forEach(funcName => {
        checks.push({
            name: `Function: ${funcName}`,
            status: typeof window[funcName] === 'function' ? 'success' : 'error',
            message: typeof window[funcName] === 'function' ? 'Available' : 'Not defined'
        });
    });
    
    // Verificar elementos DOM críticos
    const elements = [
        'executive-section',
        'pipeline-section',
        'milestones-section', 
        'financials-section',
        'dataroom-section'
    ];
    
    elements.forEach(elementId => {
        const element = document.getElementById(elementId);
        checks.push({
            name: `DOM Element: ${elementId}`,
            status: element ? 'success' : 'error',
            message: element ? 'Found' : 'Missing'
        });
    });
    
    diagnosticsData.frontend = checks.map(check => ({
        ...check,
        timestamp: new Date()
    }));
}

/**
 * Verificar rendimiento
 */
async function checkPerformance() {
    // Medir tiempo de carga de página
    const navigationTiming = performance.getEntriesByType('navigation')[0];
    if (navigationTiming) {
        diagnosticsData.performance.push({
            test: 'Page Load Time',
            duration: navigationTiming.loadEventEnd - navigationTiming.fetchStart,
            status: 'info'
        });
    }
    
    // Medir memoria si está disponible
    if (performance.memory) {
        diagnosticsData.performance.push({
            test: 'Memory Usage',
            duration: performance.memory.usedJSHeapSize,
            status: performance.memory.usedJSHeapSize < 50000000 ? 'success' : 'warning' // 50MB threshold
        });
    }
    
    // Probar velocidad de endpoint crítico
    const startTime = Date.now();
    try {
        await axios.get('/api/projects?limit=1');
        const endTime = Date.now();
        diagnosticsData.performance.push({
            test: 'API Response Time',
            duration: endTime - startTime,
            status: (endTime - startTime) < 1000 ? 'success' : 'warning'
        });
    } catch (error) {
        diagnosticsData.performance.push({
            test: 'API Response Time',
            duration: -1,
            status: 'error'
        });
    }
}

/**
 * Mostrar modal de diagnóstico
 */
function showDiagnosticsModal() {
    // Crear modal si no existe
    if (!document.getElementById('diagnostics-modal')) {
        const modal = document.createElement('div');
        modal.id = 'diagnostics-modal';
        modal.className = 'fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50';
        modal.innerHTML = `
            <div class="relative top-20 mx-auto p-5 border w-11/12 max-w-4xl shadow-lg rounded-md bg-white">
                <div class="mt-3">
                    <div class="flex items-center justify-between mb-4">
                        <h3 class="text-lg font-bold text-gray-900">
                            <i class="fas fa-diagnostics mr-2 text-blue-600"></i>
                            Diagnóstico del Sistema
                        </h3>
                        <button onclick="closeDiagnosticsModal()" class="text-gray-400 hover:text-gray-600">
                            <i class="fas fa-times text-xl"></i>
                        </button>
                    </div>
                    <div id="diagnostics-content">
                        <div class="flex items-center justify-center py-8">
                            <i class="fas fa-spinner fa-spin text-3xl text-blue-600 mr-4"></i>
                            <span class="text-lg">Ejecutando diagnóstico...</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    } else {
        document.getElementById('diagnostics-modal').classList.remove('hidden');
    }
}

/**
 * Cerrar modal de diagnóstico
 */
function closeDiagnosticsModal() {
    const modal = document.getElementById('diagnostics-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

/**
 * Mostrar resultados del diagnóstico
 */
function displayDiagnosticResults() {
    const content = document.getElementById('diagnostics-content');
    if (!content) return;
    
    const totalErrors = diagnosticsData.errors.length;
    const criticalErrors = diagnosticsData.errors.filter(e => e.critical).length;
    const endpointErrors = diagnosticsData.endpoints.filter(e => e.status === 'error').length;
    const databaseErrors = diagnosticsData.database.filter(d => d.status === 'error').length;
    
    content.innerHTML = `
        <!-- Resumen General -->
        <div class="bg-gray-50 rounded-lg p-4 mb-6">
            <h4 class="font-semibold text-gray-900 mb-3">
                <i class="fas fa-chart-bar mr-2"></i>Resumen General
            </h4>
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div class="text-center">
                    <div class="text-2xl font-bold ${totalErrors === 0 ? 'text-green-600' : 'text-red-600'}">
                        ${totalErrors}
                    </div>
                    <div class="text-sm text-gray-600">Errores Totales</div>
                </div>
                <div class="text-center">
                    <div class="text-2xl font-bold ${criticalErrors === 0 ? 'text-green-600' : 'text-red-600'}">
                        ${criticalErrors}
                    </div>
                    <div class="text-sm text-gray-600">Errores Críticos</div>
                </div>
                <div class="text-center">
                    <div class="text-2xl font-bold ${endpointErrors === 0 ? 'text-green-600' : 'text-orange-600'}">
                        ${endpointErrors}
                    </div>
                    <div class="text-sm text-gray-600">API Issues</div>
                </div>
                <div class="text-center">
                    <div class="text-2xl font-bold ${databaseErrors === 0 ? 'text-green-600' : 'text-red-600'}">
                        ${databaseErrors}
                    </div>
                    <div class="text-sm text-gray-600">DB Issues</div>
                </div>
            </div>
        </div>

        <!-- Tabs de resultados -->
        <div class="border-b border-gray-200 mb-4">
            <nav class="-mb-px flex space-x-8">
                <button onclick="showDiagnosticTab('endpoints')" class="diagnostic-tab active border-b-2 border-blue-500 py-2 px-1 text-blue-600 font-medium text-sm">
                    API Endpoints
                </button>
                <button onclick="showDiagnosticTab('database')" class="diagnostic-tab border-b-2 border-transparent py-2 px-1 text-gray-500 hover:text-gray-700 font-medium text-sm">
                    Base de Datos
                </button>
                <button onclick="showDiagnosticTab('frontend')" class="diagnostic-tab border-b-2 border-transparent py-2 px-1 text-gray-500 hover:text-gray-700 font-medium text-sm">
                    Frontend
                </button>
                <button onclick="showDiagnosticTab('performance')" class="diagnostic-tab border-b-2 border-transparent py-2 px-1 text-gray-500 hover:text-gray-700 font-medium text-sm">
                    Rendimiento
                </button>
                <button onclick="showDiagnosticTab('errors')" class="diagnostic-tab border-b-2 border-transparent py-2 px-1 text-gray-500 hover:text-gray-700 font-medium text-sm">
                    Errores (${totalErrors})
                </button>
            </nav>
        </div>

        <!-- Contenido de tabs -->
        <div id="diagnostic-tabs-content">
            ${generateEndpointsTab()}
        </div>

        <!-- Acciones -->
        <div class="flex justify-between items-center mt-6 pt-4 border-t border-gray-200">
            <div class="text-sm text-gray-500">
                Última verificación: ${diagnosticsData.lastCheck?.toLocaleString()}
            </div>
            <div class="space-x-3">
                <button onclick="exportDiagnostics()" class="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700">
                    <i class="fas fa-download mr-2"></i>Exportar
                </button>
                <button onclick="runFullDiagnostics()" class="bg-green-600 text-white px-4 py-2 rounded text-sm hover:bg-green-700">
                    <i class="fas fa-sync mr-2"></i>Volver a ejecutar
                </button>
                <button onclick="fixKnownIssues()" class="bg-orange-600 text-white px-4 py-2 rounded text-sm hover:bg-orange-700">
                    <i class="fas fa-wrench mr-2"></i>Reparar Issues
                </button>
            </div>
        </div>
    `;
}

/**
 * Mostrar tab específico del diagnóstico
 */
function showDiagnosticTab(tabName) {
    // Update tab styles
    document.querySelectorAll('.diagnostic-tab').forEach(tab => {
        tab.className = 'diagnostic-tab border-b-2 border-transparent py-2 px-1 text-gray-500 hover:text-gray-700 font-medium text-sm';
    });
    
    event.target.className = 'diagnostic-tab active border-b-2 border-blue-500 py-2 px-1 text-blue-600 font-medium text-sm';
    
    // Update content
    const content = document.getElementById('diagnostic-tabs-content');
    switch(tabName) {
        case 'endpoints':
            content.innerHTML = generateEndpointsTab();
            break;
        case 'database':
            content.innerHTML = generateDatabaseTab();
            break;
        case 'frontend':
            content.innerHTML = generateFrontendTab();
            break;
        case 'performance':
            content.innerHTML = generatePerformanceTab();
            break;
        case 'errors':
            content.innerHTML = generateErrorsTab();
            break;
    }
}

/**
 * Generar tab de endpoints
 */
function generateEndpointsTab() {
    return `
        <div class="space-y-2">
            ${diagnosticsData.endpoints.map(endpoint => `
                <div class="flex items-center justify-between p-3 rounded border ${
                    endpoint.status === 'success' ? 'border-green-200 bg-green-50' :
                    endpoint.status === 'warning' ? 'border-yellow-200 bg-yellow-50' :
                    'border-red-200 bg-red-50'
                }">
                    <div class="flex items-center">
                        <i class="fas fa-${
                            endpoint.status === 'success' ? 'check-circle text-green-600' :
                            endpoint.status === 'warning' ? 'exclamation-triangle text-yellow-600' :
                            'times-circle text-red-600'
                        } mr-3"></i>
                        <div>
                            <div class="font-medium">${endpoint.name}</div>
                            <div class="text-sm text-gray-600">${endpoint.url}</div>
                            ${endpoint.error ? `<div class="text-sm text-red-600">${endpoint.error}</div>` : ''}
                        </div>
                    </div>
                    <div class="text-right text-sm">
                        <div class="font-medium">${endpoint.statusCode}</div>
                        <div class="text-gray-600">${endpoint.responseTime}ms</div>
                        ${endpoint.dataSize ? `<div class="text-gray-500">${(endpoint.dataSize / 1024).toFixed(1)}KB</div>` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

/**
 * Generar tab de base de datos
 */
function generateDatabaseTab() {
    return `
        <div class="space-y-2">
            ${diagnosticsData.database.map(db => `
                <div class="flex items-center justify-between p-3 rounded border ${
                    db.status === 'success' ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
                }">
                    <div class="flex items-center">
                        <i class="fas fa-${db.status === 'success' ? 'database text-green-600' : 'times-circle text-red-600'} mr-3"></i>
                        <div>
                            <div class="font-medium">Tabla: ${db.table}</div>
                            ${db.error ? `<div class="text-sm text-red-600">${db.error}</div>` : ''}
                        </div>
                    </div>
                    <div class="text-right text-sm">
                        ${db.count !== undefined ? `<div class="font-medium">${db.count.toLocaleString()} registros</div>` : ''}
                        <div class="text-gray-600">${db.timestamp.toLocaleTimeString()}</div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

/**
 * Generar tab de frontend
 */
function generateFrontendTab() {
    return `
        <div class="space-y-2">
            ${diagnosticsData.frontend.map(check => `
                <div class="flex items-center justify-between p-3 rounded border ${
                    check.status === 'success' ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
                }">
                    <div class="flex items-center">
                        <i class="fas fa-${check.status === 'success' ? 'check-circle text-green-600' : 'times-circle text-red-600'} mr-3"></i>
                        <div>
                            <div class="font-medium">${check.name}</div>
                            <div class="text-sm text-gray-600">${check.message}</div>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

/**
 * Generar tab de rendimiento
 */
function generatePerformanceTab() {
    return `
        <div class="space-y-2">
            ${diagnosticsData.performance.map(perf => `
                <div class="flex items-center justify-between p-3 rounded border ${
                    perf.status === 'success' ? 'border-green-200 bg-green-50' :
                    perf.status === 'warning' ? 'border-yellow-200 bg-yellow-50' :
                    perf.status === 'error' ? 'border-red-200 bg-red-50' :
                    'border-blue-200 bg-blue-50'
                }">
                    <div class="flex items-center">
                        <i class="fas fa-tachometer-alt ${
                            perf.status === 'success' ? 'text-green-600' :
                            perf.status === 'warning' ? 'text-yellow-600' :
                            perf.status === 'error' ? 'text-red-600' :
                            'text-blue-600'
                        } mr-3"></i>
                        <div>
                            <div class="font-medium">${perf.test}</div>
                        </div>
                    </div>
                    <div class="text-right text-sm">
                        <div class="font-medium">
                            ${perf.test.includes('Memory') ? 
                                `${(perf.duration / 1024 / 1024).toFixed(1)} MB` : 
                                perf.duration === -1 ? 'Error' : `${perf.duration}ms`
                            }
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

/**
 * Generar tab de errores
 */
function generateErrorsTab() {
    if (diagnosticsData.errors.length === 0) {
        return `
            <div class="text-center py-8 text-gray-500">
                <i class="fas fa-check-circle text-4xl text-green-600 mb-4"></i>
                <div class="text-lg font-medium">¡Sin errores detectados!</div>
                <div>El sistema está funcionando correctamente.</div>
            </div>
        `;
    }
    
    return `
        <div class="space-y-2">
            ${diagnosticsData.errors.map(error => `
                <div class="p-3 rounded border border-red-200 bg-red-50">
                    <div class="flex items-start">
                        <i class="fas fa-exclamation-triangle text-red-600 mr-3 mt-1"></i>
                        <div class="flex-1">
                            <div class="flex items-center mb-1">
                                <div class="font-medium text-red-900">${error.type.replace('_', ' ').toUpperCase()}</div>
                                ${error.critical ? '<span class="ml-2 px-2 py-1 bg-red-200 text-red-800 text-xs rounded-full">CRÍTICO</span>' : ''}
                            </div>
                            <div class="text-red-700">${error.message}</div>
                            ${error.endpoint ? `<div class="text-sm text-red-600 mt-1">Endpoint: ${error.endpoint}</div>` : ''}
                            ${error.table ? `<div class="text-sm text-red-600 mt-1">Tabla: ${error.table}</div>` : ''}
                            <div class="text-xs text-red-500 mt-2">${error.timestamp.toLocaleString()}</div>
                        </div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

/**
 * Exportar diagnóstico
 */
function exportDiagnostics() {
    const reportData = {
        ...diagnosticsData,
        exportedAt: new Date(),
        userAgent: navigator.userAgent,
        url: window.location.href
    };
    
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cortex-diagnostics-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
    
    showNotification('Diagnóstico exportado correctamente', 'success');
}

/**
 * Intentar reparar issues conocidos
 */
async function fixKnownIssues() {
    const fixes = [];
    
    try {
        showNotification('Ejecutando reparaciones automáticas...', 'info');
        
        // Fix 1: Intentar inicializar servicios no cargados
        const functions = ['initializeExecutiveView', 'initializePipelineDeepDive', 'initializeMilestonesRTB', 'initializeFinancials', 'initializeDataRoom'];
        
        for (const funcName of functions) {
            if (typeof window[funcName] === 'function') {
                try {
                    await window[funcName]();
                    fixes.push(`✅ ${funcName} inicializado correctamente`);
                } catch (error) {
                    fixes.push(`❌ Error inicializando ${funcName}: ${error.message}`);
                }
            }
        }
        
        // Fix 2: Recargar datos si hay errores de endpoints críticos
        const criticalEndpointErrors = diagnosticsData.endpoints.filter(e => e.critical && e.status === 'error');
        if (criticalEndpointErrors.length > 0) {
            fixes.push(`⚠️ ${criticalEndpointErrors.length} endpoints críticos fallan - se recomienda revisar el servidor`);
        }
        
        // Mostrar resultados
        alert(`Reparaciones ejecutadas:\n\n${fixes.join('\n')}`);
        
        // Re-ejecutar diagnóstico
        setTimeout(() => {
            runFullDiagnostics();
        }, 2000);
        
    } catch (error) {
        console.error('Error en reparaciones:', error);
        showNotification('Error ejecutando reparaciones: ' + error.message, 'error');
    }
}

/**
 * Botón de acceso rápido al diagnóstico
 */
function addDiagnosticsButton() {
    // Solo agregar si no existe
    if (document.getElementById('diagnostics-btn')) return;
    
    const button = document.createElement('button');
    button.id = 'diagnostics-btn';
    button.className = 'fixed bottom-4 right-4 bg-red-600 text-white p-3 rounded-full shadow-lg hover:bg-red-700 transition-colors z-40';
    button.innerHTML = '<i class="fas fa-stethoscope"></i>';
    button.title = 'Ejecutar diagnóstico del sistema';
    button.onclick = runFullDiagnostics;
    
    document.body.appendChild(button);
}

// Agregar el botón cuando se carga la página
document.addEventListener('DOMContentLoaded', addDiagnosticsButton);

// Auto-diagnóstico ligero cada 5 minutos
setInterval(() => {
    console.log('🔍 Ejecutando auto-diagnóstico ligero...');
    checkEndpointsHealth().then(() => {
        const criticalErrors = diagnosticsData.endpoints.filter(e => e.critical && e.status === 'error').length;
        if (criticalErrors > 0) {
            console.warn(`⚠️ ${criticalErrors} endpoints críticos fallan`);
            // Opcional: mostrar notificación
            if (typeof showNotification === 'function') {
                showNotification(`${criticalErrors} servicios críticos no responden`, 'warning');
            }
        }
    });
}, 5 * 60 * 1000);

// Exponer función globalmente
window.runFullDiagnostics = runFullDiagnostics;
window.showDiagnosticTab = showDiagnosticTab;
window.closeDiagnosticsModal = closeDiagnosticsModal;