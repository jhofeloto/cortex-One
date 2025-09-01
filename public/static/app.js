// Cortex Energy Investment Management - Frontend JavaScript

// Global state
let dashboardData = null;
let projectsData = [];
let currentSection = 'dashboard';

// Charts
let technologyChart = null;
let pipelineChart = null;
let chartsInitialized = false;

// Initialize application
document.addEventListener('DOMContentLoaded', function() {
    initializeNavigation();
    loadDashboardData();
    setupFilters();
});

// Handle window resize properly for charts
let resizeTimeout;
window.addEventListener('resize', function() {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(function() {
        if (technologyChart) {
            technologyChart.resize();
        }
        if (pipelineChart) {
            pipelineChart.resize();
        }
    }, 250);
});

// Navigation handling
function initializeNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');
    
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.getAttribute('href').replace('#', '');
            showSection(section);
            updateActiveNavLink(this);
        });
    });
}

function updateActiveNavLink(activeLink) {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.classList.remove('border-cortex-blue', 'text-gray-900');
        link.classList.add('border-transparent', 'text-gray-500');
    });
    
    activeLink.classList.remove('border-transparent', 'text-gray-500');
    activeLink.classList.add('border-cortex-blue', 'text-gray-900');
}

function showSection(sectionName) {
    // Hide all sections
    const sections = ['dashboard', 'projects', 'investments', 'portfolio'];
    sections.forEach(section => {
        const element = document.getElementById(`${section}-section`);
        if (element) {
            element.classList.add('hidden');
        }
    });
    
    // Show selected section
    const targetSection = document.getElementById(`${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.remove('hidden');
        targetSection.classList.add('fade-in');
    }
    
    currentSection = sectionName;
    
    // Load section-specific data
    switch (sectionName) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'projects':
            loadProjectsData();
            break;
        case 'investments':
            loadInvestmentsData();
            break;
        case 'portfolio':
            loadPortfolioData();
            break;
    }
}

// Dashboard functions
async function loadDashboardData() {
    try {
        showLoading('dashboard-section');
        
        const response = await axios.get('/api/dashboard');
        dashboardData = response.data;
        
        updateDashboardSummary(dashboardData.summary);
        updateRecentProjects(dashboardData.recentProjects);
        
        // Load analytics data for charts
        const [technologyResponse, pipelineResponse] = await Promise.all([
            axios.get('/api/analytics/technology-allocation'),
            axios.get('/api/analytics/investment-pipeline')
        ]);
        
        // Only initialize charts once or when data changes
        setTimeout(() => {
            createTechnologyChart(technologyResponse.data);
            createPipelineChart(pipelineResponse.data);
            chartsInitialized = true;
        }, 100);
        
        hideLoading('dashboard-section');
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        showError('Error al cargar los datos del dashboard');
        hideLoading('dashboard-section');
    }
}

function updateDashboardSummary(summary) {
    document.getElementById('total-projects').textContent = summary.totalProjects || 0;
    document.getElementById('total-investment').textContent = formatCurrency(summary.totalAmount || 0);
    document.getElementById('deployed-amount').textContent = formatCurrency(summary.deployedAmount || 0);
    document.getElementById('committed-amount').textContent = formatCurrency(summary.committedAmount || 0);
}

function updateRecentProjects(projects) {
    const container = document.getElementById('recent-projects');
    if (!container) return;
    
    if (!projects || projects.length === 0) {
        container.innerHTML = '<li class="px-4 py-4 text-gray-500 text-center">No hay proyectos recientes</li>';
        return;
    }
    
    container.innerHTML = projects.map(project => `
        <li class="px-4 py-4 hover:bg-gray-50 cursor-pointer" onclick="viewProjectDetail(${project.id})">
            <div class="flex items-center justify-between">
                <div class="flex items-center">
                    <div class="flex-shrink-0">
                        <div class="h-8 w-8 rounded-full bg-${getTechnologyColor(project.technology)}-500 flex items-center justify-center">
                            <i class="${getTechnologyIcon(project.technology)} text-white text-sm"></i>
                        </div>
                    </div>
                    <div class="ml-4">
                        <div class="text-sm font-medium text-gray-900">${project.name}</div>
                        <div class="text-sm text-gray-500">${project.project_code} • ${project.developer_name || 'N/A'}</div>
                    </div>
                </div>
                <div class="flex items-center space-x-3">
                    <span class="status-badge status-${project.status}">${getStatusText(project.status)}</span>
                    <div class="text-sm text-gray-500">${formatDate(project.created_at)}</div>
                </div>
            </div>
        </li>
    `).join('');
}

// Projects functions
async function loadProjectsData() {
    try {
        showLoading('projects-section');
        
        const filters = getProjectFilters();
        const queryParams = new URLSearchParams(filters).toString();
        
        const response = await axios.get(`/api/projects?${queryParams}`);
        projectsData = response.data;
        
        updateProjectsTable(projectsData);
        hideLoading('projects-section');
    } catch (error) {
        console.error('Error loading projects data:', error);
        showError('Error al cargar los datos de proyectos');
        hideLoading('projects-section');
    }
}

function getProjectFilters() {
    return {
        status: document.getElementById('status-filter')?.value || '',
        technology: document.getElementById('technology-filter')?.value || '',
        stage: document.getElementById('stage-filter')?.value || ''
    };
}

function setupFilters() {
    const filters = ['status-filter', 'technology-filter', 'stage-filter'];
    filters.forEach(filterId => {
        const element = document.getElementById(filterId);
        if (element) {
            element.addEventListener('change', () => {
                if (currentSection === 'projects') {
                    loadProjectsData();
                }
            });
        }
    });
}

function updateProjectsTable(projects) {
    const tbody = document.getElementById('projects-table');
    if (!tbody) return;
    
    if (!projects || projects.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="px-6 py-4 text-center text-gray-500">No se encontraron proyectos</td></tr>';
        return;
    }
    
    tbody.innerHTML = projects.map(project => `
        <tr class="hover:bg-gray-50 cursor-pointer" onclick="viewProjectDetail(${project.id})">
            <td class="px-6 py-4 whitespace-nowrap">
                <div class="flex items-center">
                    <div class="flex-shrink-0 h-8 w-8">
                        <div class="h-8 w-8 rounded-full bg-${getTechnologyColor(project.technology)}-500 flex items-center justify-center">
                            <i class="${getTechnologyIcon(project.technology)} text-white text-sm"></i>
                        </div>
                    </div>
                    <div class="ml-4">
                        <div class="text-sm font-medium text-gray-900">${project.name}</div>
                        <div class="text-sm text-gray-500">${project.project_code}</div>
                    </div>
                </div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-${getTechnologyColor(project.technology)}-100 text-${getTechnologyColor(project.technology)}-800">
                    ${getTechnologyText(project.technology)}
                </span>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${project.capacity_mw ? `${project.capacity_mw} MW` : 'N/A'}
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <span class="status-badge status-${project.status}">${getStatusText(project.status)}</span>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${project.investment_amount ? formatCurrency(project.investment_amount) : formatCurrency(project.target_investment || 0)}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${project.investment_irr ? `${project.investment_irr}%` : 'N/A'}
            </td>
        </tr>
    `).join('');
}

// Chart functions
function createTechnologyChart(data) {
    const ctx = document.getElementById('technologyChart');
    if (!ctx || !data) return;
    
    if (technologyChart) {
        technologyChart.destroy();
        technologyChart = null;
    }
    
    const colors = [
        '#EAB308', '#3B82F6', '#06B6D4', '#8B5CF6',
        '#EF4444', '#10B981', '#6B7280', '#4F46E5'
    ];
    
    technologyChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: data.map(item => getTechnologyText(item.technology)),
            datasets: [{
                data: data.map(item => item.total_investment || 0),
                backgroundColor: colors.slice(0, data.length),
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            aspectRatio: 1,
            layout: {
                padding: 10
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 15,
                        usePointStyle: true,
                        font: {
                            size: 12
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = formatCurrency(context.raw);
                            return `${label}: ${value}`;
                        }
                    }
                }
            },
            animation: {
                duration: 1000
            }
        }
    });
}

function createPipelineChart(data) {
    const ctx = document.getElementById('pipelineChart');
    if (!ctx || !data) return;
    
    if (pipelineChart) {
        pipelineChart.destroy();
        pipelineChart = null;
    }
    
    pipelineChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(item => getStageText(item.stage)),
            datasets: [{
                label: 'Inversión Objetivo',
                data: data.map(item => item.total_target_investment || 0),
                backgroundColor: 'rgba(59, 130, 246, 0.6)',
                borderColor: 'rgb(59, 130, 246)',
                borderWidth: 1
            }, {
                label: 'Inversión Comprometida',
                data: data.map(item => item.committed_amount || 0),
                backgroundColor: 'rgba(16, 185, 129, 0.6)',
                borderColor: 'rgb(16, 185, 129)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            aspectRatio: 1.5,
            layout: {
                padding: {
                    top: 10,
                    right: 10,
                    bottom: 10,
                    left: 10
                }
            },
            scales: {
                x: {
                    ticks: {
                        maxRotation: 45,
                        font: {
                            size: 11
                        }
                    }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return formatCurrencyShort(value);
                        },
                        font: {
                            size: 11
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        padding: 15,
                        font: {
                            size: 12
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: ${formatCurrency(context.raw)}`;
                        }
                    }
                }
            },
            animation: {
                duration: 1000
            }
        }
    });
}

// Utility functions
function formatCurrency(amount) {
    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
}

function formatCurrencyShort(amount) {
    if (amount >= 1000000000) {
        return `$${(amount / 1000000000).toFixed(1)}B`;
    } else if (amount >= 1000000) {
        return `$${(amount / 1000000).toFixed(1)}M`;
    } else if (amount >= 1000) {
        return `$${(amount / 1000).toFixed(1)}K`;
    }
    return `$${amount}`;
}

function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('es-ES');
}

function getTechnologyText(technology) {
    const texts = {
        solar: 'Solar',
        wind: 'Eólica',
        hydro: 'Hidráulica',
        battery: 'Almacenamiento',
        geothermal: 'Geotérmica',
        biomass: 'Biomasa',
        hydrogen: 'Hidrógeno',
        nuclear: 'Nuclear',
        transmission: 'Transmisión',
        other: 'Otro'
    };
    return texts[technology] || technology;
}

function getTechnologyIcon(technology) {
    const icons = {
        solar: 'fas fa-sun',
        wind: 'fas fa-wind',
        hydro: 'fas fa-water',
        battery: 'fas fa-battery-full',
        geothermal: 'fas fa-fire',
        biomass: 'fas fa-leaf',
        hydrogen: 'fas fa-atom',
        nuclear: 'fas fa-radiation',
        transmission: 'fas fa-plug',
        other: 'fas fa-bolt'
    };
    return icons[technology] || 'fas fa-bolt';
}

function getTechnologyColor(technology) {
    const colors = {
        solar: 'yellow',
        wind: 'blue',
        hydro: 'cyan',
        battery: 'purple',
        geothermal: 'red',
        biomass: 'green',
        hydrogen: 'gray',
        nuclear: 'indigo',
        transmission: 'pink',
        other: 'gray'
    };
    return colors[technology] || 'gray';
}

function getStatusText(status) {
    const texts = {
        pipeline: 'Pipeline',
        development: 'Desarrollo',
        construction: 'Construcción',
        operational: 'Operacional',
        decommissioned: 'Desmantelado',
        cancelled: 'Cancelado'
    };
    return texts[status] || status;
}

function getStageText(stage) {
    const texts = {
        early_stage: 'Etapa Temprana',
        development: 'Desarrollo',
        ready_to_build: 'Listo para Construir',
        under_construction: 'En Construcción',
        operational: 'Operacional',
        exit: 'Salida'
    };
    return texts[stage] || stage;
}

function showLoading(containerId) {
    const container = document.getElementById(containerId);
    if (container) {
        container.classList.add('loading');
    }
}

function hideLoading(containerId) {
    const container = document.getElementById(containerId);
    if (container) {
        container.classList.remove('loading');
    }
}

function showError(message) {
    // Simple error notification - could be enhanced with a proper notification system
    alert(message);
}

function viewProjectDetail(projectId) {
    // Navigate to project detail view
    console.log('View project detail:', projectId);
    // This would typically open a modal or navigate to a detail page
}

// Placeholder functions for other sections
async function loadInvestmentsData() {
    console.log('Loading investments data...');
}

async function loadPortfolioData() {
    console.log('Loading portfolio data...');
}