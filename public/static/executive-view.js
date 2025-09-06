// Executive/GP View - Página 1 del Storyboard
// Hero KPIs, Deal Funnel, Top 10 Deals, Mapa por País

let executiveCharts = {};

// Inicializar Executive View
async function initializeExecutiveView() {
    console.log('Initializing Executive View...');
    
    // Llamar a la nueva vista McKinsey
    if (typeof initializeMcKinseyExecutiveView === 'function') {
        await initializeMcKinseyExecutiveView();
    } else {
        // Fallback a funciones originales
        await Promise.all([
            loadHeroKPIs(),
            loadDealFunnel(),
            loadTopDeals(),
            loadCountryMap(),
            loadCapexVsBudget()
        ]);
    }
    
    console.log('Executive View initialized');
}

// Cargar Hero KPIs
async function loadHeroKPIs() {
    try {
        const response = await axios.get('/api/multi-sheets/executive/stats');
        const data = response.data;
        
        console.log('Hero KPIs data:', data); // Debug log
        
        // Actualizar Hero KPIs
        document.getElementById('hero-projects').textContent = data.total_projects || 0;
        document.getElementById('hero-risk-adj-mw').textContent = 
            (data.total_mw || 0).toLocaleString(undefined, {maximumFractionDigits: 0}) + ' MW';
        document.getElementById('hero-risk-adj-capex').textContent = 
            '$' + ((data.total_capex || 0) / 1000000).toLocaleString(undefined, {maximumFractionDigits: 0}) + 'M';
        document.getElementById('hero-risk-adj-co2').textContent = 
            ((data.total_co2_savings || 0) / 1000000).toLocaleString(undefined, {maximumFractionDigits: 1}) + 'M tCO₂/yr';
        document.getElementById('hero-rtb-90d').textContent = data.rtb_next_90_days || 0;
        document.getElementById('hero-pipeline-pct').textContent = 
            (data.avg_pipeline_percentage || 0).toFixed(1) + '%';
            
    } catch (error) {
        console.error('Error loading Hero KPIs:', error);
        console.error('Error details:', error.response?.data);
    }
}

// Cargar Deal Funnel
async function loadDealFunnel() {
    try {
        const response = await axios.get('/api/multi-sheets/executive/deal-funnel');
        const data = response.data;
        
        // Crear gráfico de Deal Funnel
        const ctx = document.getElementById('dealFunnelChart').getContext('2d');
        
        if (executiveCharts.dealFunnel) {
            executiveCharts.dealFunnel.destroy();
        }
        
        const labels = data.map(item => item.status_en);
        const percentages = data.map(item => item.percentage);
        const mwData = data.map(item => item.total_mw);
        
        executiveCharts.dealFunnel = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: '% Pipeline',
                    data: percentages,
                    backgroundColor: [
                        '#3B82F6', // Pipeline - Blue
                        '#10B981', // Development - Green  
                        '#F59E0B', // RTB - Amber
                        '#EF4444'  // Construction - Red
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
                        text: 'Deal Funnel - % y MW por Status',
                        font: { size: 16, weight: 'bold' }
                    },
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            afterBody: function(context) {
                                const index = context[0].dataIndex;
                                const mw = mwData[index];
                                const count = data[index].project_count;
                                return [`${mw.toFixed(1)} MW`, `${count} proyectos`];
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        ticks: {
                            callback: function(value) {
                                return value + '%';
                            }
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading Deal Funnel:', error);
    }
}

// Cargar Top 10 Deals
async function loadTopDeals() {
    try {
        const response = await axios.get('/api/multi-sheets/executive/top-deals');
        const data = response.data;
        
        const container = document.getElementById('top-deals-list');
        container.innerHTML = '';
        
        data.slice(0, 10).forEach((deal, index) => {
            const dealCard = document.createElement('div');
            dealCard.className = 'bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow';
            
            // Status color
            const statusColors = {
                'Pipeline': 'bg-blue-100 text-blue-800',
                'Development': 'bg-green-100 text-green-800',
                'RTB': 'bg-yellow-100 text-yellow-800',
                'Construction': 'bg-red-100 text-red-800'
            };
            
            dealCard.innerHTML = `
                <div class="flex items-center justify-between mb-3">
                    <div class="flex items-center">
                        <div class="w-6 h-6 bg-cortex-blue text-white rounded-full flex items-center justify-center text-xs font-bold mr-3">
                            ${index + 1}
                        </div>
                        <h4 class="font-semibold text-gray-900 text-sm">${deal.project_name}</h4>
                    </div>
                    <span class="px-2 py-1 text-xs font-medium rounded-full ${statusColors[deal.status_en] || 'bg-gray-100 text-gray-800'}">
                        ${deal.status_en}
                    </span>
                </div>
                
                <div class="grid grid-cols-2 gap-3 mb-3">
                    <div>
                        <div class="text-xs text-gray-500">CO₂ 25 años</div>
                        <div class="font-semibold text-sm">${(deal.co2_savings_25y / 1000000).toFixed(1)}M tCO₂</div>
                    </div>
                    <div>
                        <div class="text-xs text-gray-500">CAPEX</div>
                        <div class="font-semibold text-sm">$${(deal.capex_usd / 1000000).toFixed(0)}M</div>
                    </div>
                    <div>
                        <div class="text-xs text-gray-500">Capacidad</div>
                        <div class="font-semibold text-sm">${deal.mw_capacity} MW</div>
                    </div>
                    <div>
                        <div class="text-xs text-gray-500">País</div>
                        <div class="font-semibold text-sm">${deal.country}</div>
                    </div>
                </div>
                
                <button class="w-full bg-cortex-blue text-white px-3 py-2 rounded text-xs font-medium hover:bg-blue-700 transition-colors" 
                        onclick="openDataRoom('${deal.project_id}')">
                    <i class="fas fa-folder-open mr-1"></i>
                    Abrir Data Room
                </button>
            `;
            
            container.appendChild(dealCard);
        });
        
    } catch (error) {
        console.error('Error loading Top Deals:', error);
    }
}

// Cargar Mapa por País
async function loadCountryMap() {
    try {
        const response = await axios.get('/api/financials/by-country');
        const data = response.data;
        
        // Crear gráfico de mapa (simulado con barras por ahora)
        const ctx = document.getElementById('countryMapChart').getContext('2d');
        
        if (executiveCharts.countryMap) {
            executiveCharts.countryMap.destroy();
        }
        
        const countries = data.map(item => item.country);
        const mwData = data.map(item => item.total_capex / 1000000); // CAPEX in millions
        const projectCounts = data.map(item => item.project_count);
        
        executiveCharts.countryMap = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: countries,
                datasets: [{
                    data: mwData,
                    backgroundColor: [
                        '#3B82F6', '#10B981', '#F59E0B', '#EF4444', 
                        '#8B5CF6', '#F97316', '#06B6D4', '#84CC16'
                    ],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'Distribución por País (CAPEX)',
                        font: { size: 14, weight: 'bold' }
                    },
                    legend: {
                        position: 'bottom',
                        labels: { fontSize: 12 }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const index = context.dataIndex;
                                const capex = mwData[index];
                                const projects = projectCounts[index];
                                return [`$${capex.toFixed(0)}M CAPEX`, `${projects} proyectos`];
                            }
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading Country Map:', error);
    }
}

// Cargar CAPEX vs Budget
async function loadCapexVsBudget() {
    try {
        // Simulamos datos de CAPEX vs Budget
        const ctx = document.getElementById('capexBudgetChart').getContext('2d');
        
        if (executiveCharts.capexBudget) {
            executiveCharts.capexBudget.destroy();
        }
        
        // Datos simulados - en producción vendría del endpoint
        const budgetData = [100, 95, 88, 110, 105, 92];
        const actualData = [95, 98, 85, 115, 102, 89];
        const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'];
        
        executiveCharts.capexBudget = new Chart(ctx, {
            type: 'line',
            data: {
                labels: months,
                datasets: [{
                    label: 'Budget Target',
                    data: budgetData,
                    borderColor: '#10B981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderWidth: 2,
                    fill: true
                }, {
                    label: 'Actual CAPEX',
                    data: actualData,
                    borderColor: '#3B82F6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderWidth: 2,
                    fill: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'CAPEX vs Presupuesto Objetivo',
                        font: { size: 14, weight: 'bold' }
                    },
                    legend: {
                        position: 'top',
                        labels: { fontSize: 12 }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: false,
                        ticks: {
                            callback: function(value) {
                                return '$' + value + 'M';
                            }
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading CAPEX vs Budget:', error);
    }
}

// Función para abrir Data Room
function openDataRoom(projectId) {
    // Aquí navegarías a la página 5 o abrirías un modal con documentos
    showNotification(`Abriendo Data Room para proyecto ${projectId}`, 'info');
    
    // Simular apertura de data room - en producción iría a la página de documentos
    setTimeout(() => {
        // Cambiar a la sección de sheets donde están los documentos
        showSection('sheets');
    }, 500);
}

// Actualizar todos los datos del Executive View
async function refreshExecutiveView() {
    const refreshBtn = document.getElementById('refresh-executive-btn');
    const originalText = refreshBtn.innerHTML;
    
    refreshBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Actualizando...';
    refreshBtn.disabled = true;
    
    try {
        await initializeExecutiveView();
        showSuccess('Vista ejecutiva actualizada correctamente');
    } catch (error) {
        showError('Error actualizando vista ejecutiva: ' + error.message);
    } finally {
        refreshBtn.innerHTML = originalText;
        refreshBtn.disabled = false;
    }
}

// Exportar funciones para uso global
window.initializeExecutiveView = initializeExecutiveView;
window.refreshExecutiveView = refreshExecutiveView;
window.openDataRoom = openDataRoom;

// Inicializar cuando se carga la página Executive
document.addEventListener('DOMContentLoaded', function() {
    // Se inicializará cuando se cambie a la sección executive
});