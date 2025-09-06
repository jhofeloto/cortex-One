// Cortex Energy Investment Management - Frontend JavaScript

// Global state
let dashboardData = null;
let projectsData = [];
let currentSection = 'dashboard';
let currentUser = null;
let isAuthenticated = false;

// Charts
let technologyChart = null;
let pipelineChart = null;
let performanceChart = null;
let statusChart = null;
let chartsInitialized = false;

// Initialize application
document.addEventListener('DOMContentLoaded', function() {
    checkAuthentication();
    initializeNavigation();
    setupDropdowns();
    setupFilters();
    setupModals();
    setupAllForms();
    setupGoogleAuth();
    
    // Handle URL parameters for initial page load
    const urlParams = new URLSearchParams(window.location.search);
    const page = urlParams.get('page');
    
    if (page) {
        // Small delay to ensure all initialization is complete
        setTimeout(() => {
            showSection(page);
        }, 100);
    } else {
        // Default to executive section
        setTimeout(() => {
            showSection('executive');
        }, 100);
    }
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

function updateNavigation(sectionName) {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.classList.remove('border-cortex-blue', 'text-gray-900');
        link.classList.add('border-transparent', 'text-gray-500');
        
        // Check if this link corresponds to the current section
        const href = link.getAttribute('href');
        if (href && (href.includes(sectionName) || href === `#${sectionName}`)) {
            link.classList.remove('border-transparent', 'text-gray-500');
            link.classList.add('border-cortex-blue', 'text-gray-900');
        }
    });
}

function showSection(sectionName) {
    // Hide all sections
    const sections = ['executive', 'pipeline', 'milestones', 'financials', 'dataroom', 'dashboard', 'projects', 'investments', 'portfolio', 'sheets'];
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
    
    // Update navigation
    updateNavigation(sectionName);
    
    // Load section-specific data
    switch (sectionName) {
        case 'executive':
            if (typeof initializeExecutiveView === 'function') {
                initializeExecutiveView();
            }
            break;
        case 'pipeline':
            if (typeof initializePipelineDeepDive === 'function') {
                initializePipelineDeepDive();
            }
            break;
        case 'milestones':
            if (typeof initializeMilestonesRTB === 'function') {
                initializeMilestonesRTB();
            }
            break;
        case 'financials':
            if (typeof initializeFinancials === 'function') {
                initializeFinancials();
            }
            break;
        case 'dataroom':
            if (typeof initializeDataRoom === 'function') {
                initializeDataRoom();
            }
            break;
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
        case 'sheets':
            loadSheetsData();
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

// Investments functions
async function loadInvestmentsData() {
    try {
        showLoading('investments-section');
        
        const [investmentsResponse, summaryResponse] = await Promise.all([
            axios.get('/api/investments'),
            axios.get('/api/investments/summary')
        ]);
        
        updateInvestmentsSummary(summaryResponse.data);
        updateInvestmentsTable(investmentsResponse.data);
        
        hideLoading('investments-section');
    } catch (error) {
        console.error('Error loading investments data:', error);
        showError('Error al cargar los datos de inversiones');
        hideLoading('investments-section');
    }
}

function updateInvestmentsSummary(summary) {
    document.getElementById('investments-committed').textContent = formatCurrency(summary.total_amount || 0);
    document.getElementById('investments-deployed').textContent = formatCurrency(summary.deployed_amount || 0);
    document.getElementById('investments-avg-irr').textContent = summary.avg_irr ? `${summary.avg_irr.toFixed(1)}%` : 'N/A';
}

function updateInvestmentsTable(investments) {
    const tbody = document.getElementById('investments-table');
    if (!tbody) return;
    
    if (!investments || investments.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="px-6 py-4 text-center text-gray-500">No se encontraron inversiones</td></tr>';
        return;
    }
    
    tbody.innerHTML = investments.map(investment => `
        <tr class="hover:bg-gray-50">
            <td class="px-6 py-4 whitespace-nowrap">
                <div class="flex items-center">
                    <div class="flex-shrink-0 h-8 w-8">
                        <div class="h-8 w-8 rounded-full bg-${getTechnologyColor(investment.technology)}-500 flex items-center justify-center">
                            <i class="${getTechnologyIcon(investment.technology)} text-white text-sm"></i>
                        </div>
                    </div>
                    <div class="ml-4">
                        <div class="text-sm font-medium text-gray-900">${investment.project_name}</div>
                        <div class="text-sm text-gray-500">${investment.project_code}</div>
                    </div>
                </div>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                ${formatCurrency(investment.investment_amount)}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${formatDate(investment.investment_date)}
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    ${getInvestmentTypeText(investment.investment_type)}
                </span>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${investment.ownership_percentage ? `${investment.ownership_percentage}%` : 'N/A'}
            </td>
            <td class="px-6 py-4 whitespace-nowrap">
                <span class="status-badge investment-${investment.status}">${getInvestmentStatusText(investment.status)}</span>
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${investment.expected_return ? `${investment.expected_return}%` : 'N/A'}
            </td>
        </tr>
    `).join('');
}

// Portfolio functions
async function loadPortfolioData() {
    try {
        showLoading('portfolio-section');
        
        const performanceResponse = await axios.get('/api/portfolio/performance');
        const latestPerformance = performanceResponse.data[0] || {};
        
        updatePortfolioSummary(latestPerformance);
        updatePortfolioTable(performanceResponse.data);
        
        // Load charts data
        setTimeout(() => {
            createPerformanceChart(performanceResponse.data);
            createStatusChart();
        }, 100);
        
        hideLoading('portfolio-section');
    } catch (error) {
        console.error('Error loading portfolio data:', error);
        showError('Error al cargar los datos del portfolio');
        hideLoading('portfolio-section');
    }
}

function updatePortfolioSummary(latest) {
    document.getElementById('portfolio-value').textContent = formatCurrency(latest.portfolio_value || 0);
    document.getElementById('portfolio-irr').textContent = latest.total_irr ? `${latest.total_irr}%` : 'N/A';
    document.getElementById('portfolio-moic').textContent = latest.total_moic ? `${latest.total_moic}x` : 'N/A';
    document.getElementById('portfolio-realized').textContent = formatCurrency(latest.realized_returns || 0);
}

function updatePortfolioTable(performanceData) {
    const tbody = document.getElementById('portfolio-table');
    if (!tbody) return;
    
    if (!performanceData || performanceData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="px-6 py-4 text-center text-gray-500">No hay datos de performance</td></tr>';
        return;
    }
    
    tbody.innerHTML = performanceData.map(perf => `
        <tr class="hover:bg-gray-50">
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                ${formatDate(perf.date)}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${formatCurrency(perf.total_deployed || 0)}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${formatCurrency(perf.total_committed || 0)}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                ${formatCurrency(perf.portfolio_value || 0)}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${perf.total_irr ? `${perf.total_irr}%` : 'N/A'}
            </td>
            <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                ${perf.total_moic ? `${perf.total_moic}x` : 'N/A'}
            </td>
        </tr>
    `).join('');
}

function createPerformanceChart(data) {
    const ctx = document.getElementById('performanceChart');
    if (!ctx || !data) return;
    
    if (performanceChart) {
        performanceChart.destroy();
        performanceChart = null;
    }
    
    performanceChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map(item => formatDate(item.date)),
            datasets: [{
                label: 'Valor Portfolio',
                data: data.map(item => item.portfolio_value || 0),
                borderColor: 'rgb(59, 130, 246)',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            aspectRatio: 1.5,
            layout: {
                padding: 10
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return formatCurrencyShort(value);
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return formatCurrency(context.raw);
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

function createStatusChart() {
    const ctx = document.getElementById('statusChart');
    if (!ctx) return;
    
    if (statusChart) {
        statusChart.destroy();
        statusChart = null;
    }
    
    // Mock data for status distribution
    const statusData = [
        { status: 'Operacional', value: 45 },
        { status: 'Construcción', value: 25 },
        { status: 'Desarrollo', value: 20 },
        { status: 'Pipeline', value: 10 }
    ];
    
    statusChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: statusData.map(item => item.status),
            datasets: [{
                data: statusData.map(item => item.value),
                backgroundColor: [
                    '#10B981', // Green
                    '#F59E0B', // Yellow
                    '#3B82F6', // Blue
                    '#6B7280'  // Gray
                ],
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
                            return `${context.label}: ${context.raw}%`;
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

// Modal and form functions
function setupModals() {
    const modal = document.getElementById('new-project-modal');
    const openBtns = ['new-project-btn-header'];
    const closeBtns = ['close-modal', 'cancel-project'];
    
    // Open modal
    openBtns.forEach(btnId => {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.addEventListener('click', function() {
                modal.classList.remove('hidden');
                loadDevelopersForForm();
            });
        }
    });
    
    // Close modal
    closeBtns.forEach(btnId => {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.addEventListener('click', function() {
                modal.classList.add('hidden');
                document.getElementById('new-project-form').reset();
            });
        }
    });
    
    // Close modal on outside click
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            modal.classList.add('hidden');
            document.getElementById('new-project-form').reset();
        }
    });
}

async function loadDevelopersForForm() {
    try {
        const response = await axios.get('/api/companies?type=developer');
        const select = document.getElementById('developer-select');
        
        select.innerHTML = '<option value="">Seleccionar desarrollador</option>';
        response.data.forEach(company => {
            const option = document.createElement('option');
            option.value = company.id;
            option.textContent = company.name;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading developers:', error);
    }
}

function setupNewProjectForm() {
    const form = document.getElementById('new-project-form');
    if (!form) return;
    
    // Set default date to one year from now for COD
    const codInput = form.querySelector('input[name="expected_cod"]');
    if (codInput) {
        const nextYear = new Date();
        nextYear.setFullYear(nextYear.getFullYear() + 1);
        codInput.valueAsDate = nextYear;
    }
    
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const formData = new FormData(form);
        const projectData = Object.fromEntries(formData.entries());
        
        // Convert numeric fields
        if (projectData.capacity_mw) projectData.capacity_mw = parseFloat(projectData.capacity_mw);
        if (projectData.target_investment) projectData.target_investment = parseFloat(projectData.target_investment);
        if (projectData.investment_irr) projectData.investment_irr = parseFloat(projectData.investment_irr);
        if (projectData.developer_id) projectData.developer_id = parseInt(projectData.developer_id);
        
        try {
            await axios.post('/api/projects', projectData);
            
            // Close modal and reset form
            document.getElementById('new-project-modal').classList.add('hidden');
            form.reset();
            
            // Refresh projects data if we're on projects section
            if (currentSection === 'projects') {
                loadProjectsData();
            }
            
            // Show success message
            showSuccess('Proyecto creado exitosamente');
        } catch (error) {
            console.error('Error creating project:', error);
            showError('Error al crear el proyecto');
        }
    });
}

// Utility functions for new data
function getInvestmentTypeText(type) {
    const types = {
        equity: 'Equity',
        debt: 'Deuda',
        mezzanine: 'Mezzanine',
        convertible: 'Convertible'
    };
    return types[type] || type;
}

function getInvestmentStatusText(status) {
    const statuses = {
        committed: 'Comprometido',
        deployed: 'Desembolsado',
        exited: 'Salida',
        written_off: 'Cancelado'
    };
    return statuses[status] || status;
}

function showSuccess(message) {
    // Simple success notification - could be enhanced with a proper notification system
    alert('✓ ' + message);
}

// Authentication functions
function checkAuthentication() {
    // Check if user is authenticated (localStorage or server-side check)
    const savedUser = localStorage.getItem('cortex_user');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        isAuthenticated = true;
        updateUserDisplay();
        loadDashboardData();
    } else {
        showLoginModal();
    }
}

function showLoginModal() {
    document.getElementById('login-modal').classList.remove('hidden');
}

function hideLoginModal() {
    document.getElementById('login-modal').classList.add('hidden');
}

function updateUserDisplay() {
    const userNameElement = document.getElementById('user-name');
    if (currentUser && userNameElement) {
        userNameElement.textContent = currentUser.name || 'Usuario';
    }
}

function setupGoogleAuth() {
    // Google Sign-In configuration
    window.google?.accounts.id.initialize({
        client_id: 'your-google-client-id.apps.googleusercontent.com', // Replace with actual client ID
        callback: handleGoogleCallback
    });

    const googleBtn = document.getElementById('google-login-btn');
    if (googleBtn) {
        googleBtn.addEventListener('click', function() {
            // For demo purposes, simulate successful login
            handleMockGoogleLogin();
        });
    }
}

function handleMockGoogleLogin() {
    // Mock user data for demo
    const mockUser = {
        id: 'mock-user-1',
        name: 'Juan Pérez',
        email: 'juan.perez@cortexcapital.com',
        role: 'investment_manager',
        picture: 'https://via.placeholder.com/40'
    };
    
    currentUser = mockUser;
    isAuthenticated = true;
    localStorage.setItem('cortex_user', JSON.stringify(mockUser));
    
    hideLoginModal();
    updateUserDisplay();
    loadDashboardData();
}

function handleGoogleCallback(response) {
    // Handle actual Google OAuth response
    console.log('Google login response:', response);
    // Process JWT token and create user session
}

function logout() {
    currentUser = null;
    isAuthenticated = false;
    localStorage.removeItem('cortex_user');
    showLoginModal();
}

// Dropdown functions
function setupDropdowns() {
    // Action dropdown
    const actionBtn = document.getElementById('action-dropdown-btn');
    const actionDropdown = document.getElementById('action-dropdown');
    
    if (actionBtn && actionDropdown) {
        actionBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            actionDropdown.classList.toggle('hidden');
        });
        
        // Action handlers
        document.getElementById('new-project-action')?.addEventListener('click', () => {
            actionDropdown.classList.add('hidden');
            document.getElementById('new-project-modal').classList.remove('hidden');
            loadDevelopersForForm();
        });
        
        document.getElementById('new-investment-action')?.addEventListener('click', () => {
            actionDropdown.classList.add('hidden');
            document.getElementById('new-investment-modal').classList.remove('hidden');
            loadProjectsForInvestmentForm();
        });
        
        document.getElementById('new-company-action')?.addEventListener('click', () => {
            actionDropdown.classList.add('hidden');
            document.getElementById('new-company-modal').classList.remove('hidden');
        });
        
        document.getElementById('import-data-action')?.addEventListener('click', () => {
            actionDropdown.classList.add('hidden');
            alert('Función de importar datos en desarrollo');
        });
        
        document.getElementById('sync-sheets-action')?.addEventListener('click', () => {
            actionDropdown.classList.add('hidden');
            syncSheetsNow();
        });
        
        document.getElementById('sync-enhanced-action')?.addEventListener('click', () => {
            actionDropdown.classList.add('hidden');
            syncSheetsEnhanced();
        });
    }
    
    // User dropdown
    const userBtn = document.getElementById('user-menu-btn');
    const userMenu = document.getElementById('user-menu');
    
    if (userBtn && userMenu) {
        userBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            userMenu.classList.toggle('hidden');
        });
        
        document.getElementById('logout-btn')?.addEventListener('click', logout);
    }
    
    // Close dropdowns when clicking outside
    document.addEventListener('click', function() {
        actionDropdown?.classList.add('hidden');
        userMenu?.classList.add('hidden');
    });
}

// Enhanced modal setup
function setupModals() {
    const modals = ['new-project-modal', 'new-investment-modal', 'new-company-modal'];
    
    modals.forEach(modalId => {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        
        // Close modal handlers
        const closeBtns = modal.querySelectorAll('.close-modal, .cancel-modal');
        closeBtns.forEach(btn => {
            btn.addEventListener('click', function() {
                modal.classList.add('hidden');
                const form = modal.querySelector('form');
                if (form) form.reset();
            });
        });
        
        // Close on outside click
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.classList.add('hidden');
                const form = modal.querySelector('form');
                if (form) form.reset();
            }
        });
    });
}

// Setup all forms
function setupAllForms() {
    setupNewProjectForm();
    setupNewInvestmentForm();
    setupNewCompanyForm();
    setupSheetsConfigForm();
}

function setupNewInvestmentForm() {
    const form = document.getElementById('new-investment-form');
    if (!form) return;
    
    // Set default date to today
    const dateInput = form.querySelector('input[name="investment_date"]');
    if (dateInput) {
        dateInput.valueAsDate = new Date();
    }
    
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const formData = new FormData(form);
        const investmentData = Object.fromEntries(formData.entries());
        
        // Convert numeric fields
        if (investmentData.investment_amount) investmentData.investment_amount = parseFloat(investmentData.investment_amount);
        if (investmentData.ownership_percentage) investmentData.ownership_percentage = parseFloat(investmentData.ownership_percentage);
        if (investmentData.expected_return) investmentData.expected_return = parseFloat(investmentData.expected_return);
        if (investmentData.current_valuation) investmentData.current_valuation = parseFloat(investmentData.current_valuation);
        if (investmentData.project_id) investmentData.project_id = parseInt(investmentData.project_id);
        
        // Set default currency
        investmentData.investment_currency = 'USD';
        
        try {
            await axios.post('/api/investments', investmentData);
            
            // Close modal and reset form
            document.getElementById('new-investment-modal').classList.add('hidden');
            form.reset();
            
            // Refresh investments data if we're on investments section
            if (currentSection === 'investments') {
                loadInvestmentsData();
            }
            
            showSuccess('Inversión creada exitosamente');
        } catch (error) {
            console.error('Error creating investment:', error);
            showError('Error al crear la inversión');
        }
    });
}

function setupNewCompanyForm() {
    const form = document.getElementById('new-company-form');
    if (!form) return;
    
    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const formData = new FormData(form);
        const companyData = Object.fromEntries(formData.entries());
        
        try {
            await axios.post('/api/companies', companyData);
            
            // Close modal and reset form
            document.getElementById('new-company-modal').classList.add('hidden');
            form.reset();
            
            showSuccess('Compañía creada exitosamente');
        } catch (error) {
            console.error('Error creating company:', error);
            showError('Error al crear la compañía');
        }
    });
}

async function loadProjectsForInvestmentForm() {
    try {
        const response = await axios.get('/api/projects');
        const select = document.getElementById('investment-project-select');
        
        select.innerHTML = '<option value="">Seleccionar proyecto</option>';
        response.data.forEach(project => {
            const option = document.createElement('option');
            option.value = project.id;
            option.textContent = `${project.name} (${project.project_code})`;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading projects for investment form:', error);
    }
}

// Google Sheets Integration Functions
async function loadSheetsData() {
    try {
        showLoading('sheets-section');
        
        // Load sheets status
        const statusResponse = await axios.get('/api/sheets/sync');
        updateSheetsStatus(statusResponse.data);
        
        hideLoading('sheets-section');
    } catch (error) {
        console.error('Error loading sheets data:', error);
        showError('Error al cargar datos de Google Sheets');
        hideLoading('sheets-section');
    }
}

function updateSheetsStatus(status) {
    const container = document.getElementById('sheets-status');
    if (!container) return;
    
    container.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="flex items-center">
                <div class="flex-shrink-0">
                    <div class="h-8 w-8 rounded-full ${status.sync_enabled ? 'bg-green-100' : 'bg-gray-100'} flex items-center justify-center">
                        <i class="fas ${status.sync_enabled ? 'fa-check text-green-600' : 'fa-times text-gray-400'}"></i>
                    </div>
                </div>
                <div class="ml-3">
                    <div class="text-sm font-medium text-gray-900">Estado de Sincronización</div>
                    <div class="text-sm text-gray-500">${status.sync_enabled ? 'Activada' : 'Desactivada'}</div>
                </div>
            </div>
            
            <div class="flex items-center">
                <div class="flex-shrink-0">
                    <div class="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                        <i class="fas fa-clock text-blue-600"></i>
                    </div>
                </div>
                <div class="ml-3">
                    <div class="text-sm font-medium text-gray-900">Última Sincronización</div>
                    <div class="text-sm text-gray-500">${status.last_sync ? formatDateTime(status.last_sync) : 'Nunca'}</div>
                </div>
            </div>
            
            <div class="flex items-center">
                <div class="flex-shrink-0">
                    <div class="h-8 w-8 rounded-full bg-purple-100 flex items-center justify-center">
                        <i class="fas fa-table text-purple-600"></i>
                    </div>
                </div>
                <div class="ml-3">
                    <div class="text-sm font-medium text-gray-900">Hojas Disponibles</div>
                    <div class="text-sm text-gray-500">${status.available_sheets ? status.available_sheets.length : 0} hojas configuradas</div>
                </div>
            </div>
            
            <div class="flex items-center">
                <div class="flex-shrink-0">
                    <div class="h-8 w-8 rounded-full bg-orange-100 flex items-center justify-center">
                        <i class="fas fa-sync text-orange-600"></i>
                    </div>
                </div>
                <div class="ml-3">
                    <div class="text-sm font-medium text-gray-900">Intervalo de Sync</div>
                    <div class="text-sm text-gray-500">Cada ${status.sync_interval || 15} minutos</div>
                </div>
            </div>
        </div>
    `;
}

function setupSheetsConfigForm() {
    // Configure sheets button
    const configureBtn = document.getElementById('configure-sheets-btn');
    if (configureBtn) {
        configureBtn.addEventListener('click', function() {
            document.getElementById('sheets-config-modal').classList.remove('hidden');
        });
    }
    
    // Download template button
    const templateBtn = document.getElementById('download-template-btn');
    if (templateBtn) {
        templateBtn.addEventListener('click', downloadSheetsTemplate);
    }
    
    // Sync now button
    const syncBtn = document.getElementById('sync-sheets-btn');
    if (syncBtn) {
        syncBtn.addEventListener('click', syncProjectsPipeline);
    }
    
    // Test connection button
    const testBtn = document.getElementById('test-connection-btn');
    if (testBtn) {
        testBtn.addEventListener('click', testSheetsConnection);
    }
    
    // Form submission
    const form = document.getElementById('sheets-config-form');
    if (form) {
        form.addEventListener('submit', saveSheetsConfiguration);
    }
}

async function downloadSheetsTemplate() {
    try {
        const response = await axios.get('/api/sheets/template');
        const template = response.data;
        
        // Create and download template as JSON
        const dataStr = JSON.stringify(template, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = 'cortex-energy-sheets-template.json';
        link.click();
        
        showSuccess('Template descargado exitosamente');
    } catch (error) {
        console.error('Error downloading template:', error);
        showError('Error al descargar el template');
    }
}

async function syncSheetsNow() {
    try {
        const btn = document.getElementById('sync-sheets-btn');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Sincronizando...';
        btn.disabled = true;
        
        const response = await axios.get('/api/sheets/sync');
        
        if (response.data.status === 'success') {
            showSuccess('Sincronización completada exitosamente');
            
            // Refresh data if we're on relevant sections
            if (currentSection === 'dashboard') {
                loadDashboardData();
            } else if (currentSection === 'projects') {
                loadProjectsData();
            } else if (currentSection === 'investments') {
                loadInvestmentsData();
            } else if (currentSection === 'portfolio') {
                loadPortfolioData();
            }
        }
        
        btn.innerHTML = originalText;
        btn.disabled = false;
    } catch (error) {
        console.error('Error syncing sheets:', error);
        showError('Error durante la sincronización');
        
        const btn = document.getElementById('sync-sheets-btn');
        btn.innerHTML = '<i class="fas fa-sync mr-2"></i>Sincronizar Ahora';
        btn.disabled = false;
    }
}

async function testSheetsConnection() {
    try {
        const form = document.getElementById('sheets-config-form');
        const formData = new FormData(form);
        const config = {
            spreadsheet_id: formData.get('spreadsheet_id'),
            api_key: formData.get('api_key')
        };
        
        const btn = document.getElementById('test-connection-btn');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Probando...';
        btn.disabled = true;
        
        // Test the actual connection
        const response = await axios.post('/api/sheets/test', {
            sheetId: config.spreadsheet_id,
            apiKey: config.api_key,
            sheetName: formData.get('sheet_name') || 'Projects_Pipeline'
        });
        
        if (response.data.success) {
            showSuccess(`Conexión exitosa! Encontradas ${response.data.headerCount} columnas y ${response.data.recordCount} filas.`);
        } else {
            throw new Error(response.data.message || 'Connection test failed');
        }
        
        btn.innerHTML = originalText;
        btn.disabled = false;
    } catch (error) {
        console.error('Error testing connection:', error);
        showError('Error al conectar con Google Sheets');
        
        const btn = document.getElementById('test-connection-btn');
        btn.innerHTML = '<i class="fas fa-plug mr-2"></i>Probar Conexión';
        btn.disabled = false;
    }
}

async function saveSheetsConfiguration(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const formObject = Object.fromEntries(formData.entries());
    
    const success = await configureGoogleSheets(formObject);
    
    if (success) {
        e.target.reset();
    }
}

function formatDateTime(dateString) {
    try {
        const date = new Date(dateString);
        return date.toLocaleString('es-ES');
    } catch {
        return 'Fecha inválida';
    }
}

// ===== PROJECTS PIPELINE FUNCTIONS =====

let pipelineData = [];
let currentPage = 1;
const recordsPerPage = 10;

// Initialize Projects Pipeline functionality when sheets section is shown
function initializeProjectsPipeline() {
    loadSheetsConfig();
    loadProjectsPipelineData();
    setupProjectsPipelineEvents();
}

// Setup event listeners for Projects Pipeline
function setupProjectsPipelineEvents() {
    // Refresh button
    const refreshBtn = document.getElementById('refresh-pipeline-btn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', loadProjectsPipelineData);
    }

    // Search functionality
    const searchBtn = document.getElementById('search-pipeline-btn');
    const searchInput = document.getElementById('pipeline-search');
    
    if (searchBtn && searchInput) {
        searchBtn.addEventListener('click', function() {
            const query = searchInput.value.trim();
            loadProjectsPipelineData(query);
        });
        
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                const query = this.value.trim();
                loadProjectsPipelineData(query);
            }
        });
    }

    // Pagination
    const prevPage = document.getElementById('prev-page');
    const nextPage = document.getElementById('next-page');
    const prevPageMobile = document.getElementById('prev-page-mobile');
    const nextPageMobile = document.getElementById('next-page-mobile');

    if (prevPage) prevPage.addEventListener('click', () => changePage(-1));
    if (nextPage) nextPage.addEventListener('click', () => changePage(1));
    if (prevPageMobile) prevPageMobile.addEventListener('click', () => changePage(-1));
    if (nextPageMobile) nextPageMobile.addEventListener('click', () => changePage(1));

    // Sync button
    const syncBtn = document.getElementById('sync-sheets-btn');
    if (syncBtn) {
        syncBtn.addEventListener('click', syncProjectsPipeline);
    }

    // Configure button
    const configureBtn = document.getElementById('configure-sheets-btn');
    if (configureBtn) {
        configureBtn.addEventListener('click', function() {
            const modal = document.getElementById('sheets-config-modal');
            if (modal) {
                modal.classList.remove('hidden');
            }
        });
    }
}

// Load Google Sheets configuration
async function loadSheetsConfig() {
    try {
        const response = await axios.get('/api/sheets/config');
        const config = response.data;
        
        const statusDiv = document.getElementById('sheets-status');
        const lastSyncSpan = document.getElementById('pipeline-last-sync');
        
        if (config.configured) {
            statusDiv.innerHTML = `
                <div class="flex items-center p-4 bg-green-50 rounded-lg">
                    <i class="fas fa-check-circle text-green-400 mr-3"></i>
                    <div>
                        <div class="font-medium text-green-800">Google Sheets Configurado</div>
                        <div class="text-sm text-green-700">
                            Sheet: ${config.sheet_name || 'Projects_Pipeline'} | 
                            Sync: ${config.sync_enabled ? 'Activo' : 'Inactivo'} |
                            Intervalo: ${config.sync_interval_minutes || 15} min
                        </div>
                        ${config.last_sync ? `<div class="text-xs text-green-600 mt-1">Última sync: ${formatDateTime(config.last_sync)}</div>` : ''}
                    </div>
                </div>
            `;
            
            if (lastSyncSpan) {
                lastSyncSpan.textContent = config.last_sync ? 
                    `Sync: ${new Date(config.last_sync).toLocaleString('es-ES')}` : 
                    'Configurado';
                lastSyncSpan.className = 'text-sm text-green-600 font-medium';
            }
        } else {
            statusDiv.innerHTML = `
                <div class="flex items-center p-4 bg-yellow-50 rounded-lg">
                    <i class="fas fa-exclamation-triangle text-yellow-400 mr-3"></i>
                    <div>
                        <div class="font-medium text-yellow-800">Google Sheets No Configurado</div>
                        <div class="text-sm text-yellow-700">
                            Configura tu hoja Projects_Pipeline para comenzar la sincronización.
                        </div>
                    </div>
                </div>
            `;
            
            if (lastSyncSpan) {
                lastSyncSpan.textContent = 'Configurar';
                lastSyncSpan.className = 'text-sm text-orange-600 font-medium';
            }
        }
    } catch (error) {
        console.error('Error loading sheets config:', error);
        const statusDiv = document.getElementById('sheets-status');
        if (statusDiv) {
            statusDiv.innerHTML = `
                <div class="flex items-center p-4 bg-red-50 rounded-lg">
                    <i class="fas fa-exclamation-circle text-red-400 mr-3"></i>
                    <div>
                        <div class="font-medium text-red-800">Error de Configuración</div>
                        <div class="text-sm text-red-700">No se pudo cargar la configuración</div>
                    </div>
                </div>
            `;
        }
    }
}

// Load Projects Pipeline data
async function loadProjectsPipelineData(search = '') {
    try {
        const params = new URLSearchParams({
            limit: recordsPerPage,
            offset: (currentPage - 1) * recordsPerPage
        });
        
        if (search) {
            params.append('search', search);
        }

        const response = await axios.get(`/api/projects-pipeline?${params.toString()}`);
        pipelineData = response.data;
        
        renderProjectsPipelineTable();
        updatePipelineStats();
        
    } catch (error) {
        console.error('Error loading pipeline data:', error);
        showError('Error al cargar datos del pipeline');
    }
}

// Render Projects Pipeline table
function renderProjectsPipelineTable() {
    const tableBody = document.getElementById('pipeline-data-table');
    if (!tableBody) return;

    if (pipelineData.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="4" class="px-6 py-4 text-center text-sm text-gray-500">
                    No hay datos sincronizados. Configure Google Sheets y ejecute la primera sincronización.
                </td>
            </tr>
        `;
        return;
    }

    const rows = pipelineData.map(record => {
        const parsedData = record.parsed_data || {};
        
        // Get some key fields to show
        const keyFields = Object.keys(parsedData)
            .filter(key => !key.startsWith('source_') && !key.startsWith('last_'))
            .slice(0, 4)
            .map(key => `<strong>${key}:</strong> ${parsedData[key] || 'N/A'}`)
            .join('<br>');
        
        return `
            <tr class="hover:bg-gray-50">
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    ${record.source_row_id}
                </td>
                <td class="px-6 py-4 text-sm text-gray-500">
                    <div class="max-w-xs overflow-hidden">
                        ${keyFields || 'Datos procesados'}
                    </div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    ${formatDateTime(record.last_synced)}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button onclick="viewPipelineRecord(${record.id})" 
                            class="text-cortex-blue hover:text-blue-900 mr-3">
                        <i class="fas fa-eye mr-1"></i>Ver
                    </button>
                </td>
            </tr>
        `;
    }).join('');
    
    tableBody.innerHTML = rows;
}

// Update pipeline statistics
function updatePipelineStats() {
    const countElement = document.getElementById('pipeline-count');
    if (countElement) {
        countElement.textContent = `${pipelineData.length} registros`;
    }
    
    // Update pagination info
    const showingFrom = document.getElementById('showing-from');
    const showingTo = document.getElementById('showing-to');
    const totalRecords = document.getElementById('total-records');
    const pageInfo = document.getElementById('page-info');
    
    const start = (currentPage - 1) * recordsPerPage + 1;
    const end = Math.min(currentPage * recordsPerPage, pipelineData.length);
    
    if (showingFrom) showingFrom.textContent = start;
    if (showingTo) showingTo.textContent = end;
    if (totalRecords) totalRecords.textContent = pipelineData.length;
    if (pageInfo) pageInfo.textContent = `Página ${currentPage}`;
}

// Change page
function changePage(direction) {
    const maxPage = Math.ceil(pipelineData.length / recordsPerPage);
    const newPage = currentPage + direction;
    
    if (newPage >= 1 && newPage <= maxPage) {
        currentPage = newPage;
        loadProjectsPipelineData();
    }
}

// View individual pipeline record
function viewPipelineRecord(recordId) {
    const record = pipelineData.find(r => r.id === recordId);
    if (!record) return;
    
    // Create a modal to show the detailed data
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50';
    modal.innerHTML = `
        <div class="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div class="flex items-center justify-between mb-4">
                <h3 class="text-lg font-medium text-gray-900">Registro Pipeline - Row ${record.source_row_id}</h3>
                <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-600">
                    <i class="fas fa-times text-xl"></i>
                </button>
            </div>
            
            <div class="space-y-4">
                <div>
                    <h4 class="font-medium text-gray-700 mb-2">Datos Procesados:</h4>
                    <pre class="bg-gray-100 p-4 rounded text-sm overflow-x-auto">${JSON.stringify(record.parsed_data, null, 2)}</pre>
                </div>
                
                <div>
                    <h4 class="font-medium text-gray-700 mb-2">Datos Raw:</h4>
                    <pre class="bg-gray-100 p-4 rounded text-sm overflow-x-auto">${JSON.stringify(record.raw_data, null, 2)}</pre>
                </div>
                
                <div class="text-sm text-gray-500">
                    <p><strong>Última sincronización:</strong> ${formatDateTime(record.last_synced)}</p>
                    <p><strong>Creado:</strong> ${formatDateTime(record.created_at)}</p>
                </div>
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
}

// Sync Projects Pipeline from Google Sheets
async function syncProjectsPipeline() {
    const syncBtn = document.getElementById('sync-sheets-btn');
    if (syncBtn) {
        const originalHTML = syncBtn.innerHTML;
        syncBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Sincronizando...';
        syncBtn.disabled = true;
    }

    try {
        const response = await axios.post('/api/sheets/sync');
        
        if (response.data.success) {
            showSuccess(`Sincronización exitosa: ${response.data.results.synced} registros`);
            loadProjectsPipelineData(); // Refresh data
            loadSheetsConfig(); // Refresh config status
        } else {
            throw new Error(response.data.error || 'Sync failed');
        }
    } catch (error) {
        console.error('Sync error:', error);
        const message = error.response?.data?.details || error.response?.data?.error || error.message;
        showError(`Error en sincronización: ${message}`);
    } finally {
        if (syncBtn) {
            syncBtn.innerHTML = originalHTML;
            syncBtn.disabled = false;
        }
    }
}

// Configure Google Sheets (handle form submission)
async function configureGoogleSheets(formData) {
    try {
        // Test connection first
        const testResponse = await axios.post('/api/sheets/test', {
            sheetId: formData.spreadsheet_id,
            apiKey: formData.api_key,
            sheetName: formData.sheet_name || 'Projects_Pipeline'
        });

        if (!testResponse.data.success) {
            throw new Error(testResponse.data.message || 'Connection test failed');
        }

        // Save configuration
        const configResponse = await axios.post('/api/sheets/configure', {
            sheetId: formData.spreadsheet_id,
            apiKey: formData.api_key,
            sheetName: formData.sheet_name || 'Projects_Pipeline',
            syncEnabled: formData.sync_enabled === 'on',
            syncInterval: parseInt(formData.sync_interval) || 15
        });

        if (configResponse.data.success) {
            showSuccess('Configuración guardada exitosamente');
            loadSheetsConfig(); // Refresh config display
            
            // Close modal
            const modal = document.getElementById('sheets-config-modal');
            if (modal) {
                modal.classList.add('hidden');
            }
            
            return true;
        } else {
            throw new Error(configResponse.data.error || 'Failed to save configuration');
        }
    } catch (error) {
        console.error('Configuration error:', error);
        const message = error.response?.data?.details || error.response?.data?.error || error.message;
        showError(`Error de configuración: ${message}`);
        return false;
    }
}

// ===== DATA MIGRATION FUNCTIONS =====

// Initialize migration functionality
function initializeDataMigration() {
    loadMigrationStatus();
    setupMigrationEvents();
}

// Setup migration event listeners
function setupMigrationEvents() {
    const migrateBtn = document.getElementById('migrate-data-btn');
    if (migrateBtn) {
        migrateBtn.addEventListener('click', performDataMigration);
    }
}

// Load migration status
async function loadMigrationStatus() {
    try {
        const response = await axios.get('/api/data/migration-status');
        const status = response.data;
        
        const statusDiv = document.getElementById('migration-status');
        if (statusDiv) {
            statusDiv.innerHTML = `
                <div class="text-xs space-y-1">
                    <div><strong>Pipeline:</strong> ${status.pipeline_records} registros</div>
                    <div><strong>Sistema:</strong> ${status.companies} empresas, ${status.projects} proyectos, ${status.investments} inversiones</div>
                </div>
            `;
        }
        
        const migrateBtn = document.getElementById('migrate-data-btn');
        if (migrateBtn) {
            if (!status.migration_available) {
                migrateBtn.disabled = true;
                migrateBtn.innerHTML = '<i class="fas fa-check mr-2"></i>Sin datos para migrar';
                migrateBtn.className = migrateBtn.className.replace('bg-cortex-blue hover:bg-blue-700', 'bg-gray-400');
            } else if (status.projects > 0) {
                migrateBtn.innerHTML = '<i class="fas fa-refresh mr-2"></i>Actualizar Sistema Principal';
            }
        }
        
    } catch (error) {
        console.error('Error loading migration status:', error);
        const statusDiv = document.getElementById('migration-status');
        if (statusDiv) {
            statusDiv.innerHTML = '<div class="text-xs text-red-600">Error al cargar estado</div>';
        }
    }
}

// Perform data migration
async function performDataMigration() {
    const migrateBtn = document.getElementById('migrate-data-btn');
    if (!migrateBtn) return;
    
    const originalHTML = migrateBtn.innerHTML;
    migrateBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Migrando datos...';
    migrateBtn.disabled = true;
    
    try {
        const response = await axios.post('/api/data/migrate-pipeline');
        
        if (response.data.success) {
            const results = response.data.results;
            showSuccess(`Migración exitosa! Creadas: ${results.companies.created} empresas, ${results.projects.created} proyectos, ${results.investments.created} inversiones`);
            
            // Refresh migration status
            loadMigrationStatus();
            
            // Suggest user to go to main dashboard
            setTimeout(() => {
                const goToDashboard = confirm('¡Migración completada! ¿Quieres ir al Dashboard principal para ver tus proyectos?');
                if (goToDashboard) {
                    showSection('dashboard');
                }
            }, 2000);
            
        } else {
            throw new Error(response.data.error || 'Migration failed');
        }
        
    } catch (error) {
        console.error('Migration error:', error);
        const message = error.response?.data?.details || error.response?.data?.error || error.message;
        showError(`Error en migración: ${message}`);
    } finally {
        migrateBtn.innerHTML = originalHTML;
        migrateBtn.disabled = false;
    }
}

// Initialize when sheets section is shown
document.addEventListener('DOMContentLoaded', function() {
    const originalShowSection = window.showSection;
    window.showSection = function(section) {
        if (originalShowSection) {
            originalShowSection(section);
        }
        
        if (section === 'sheets') {
            setTimeout(() => {
                initializeProjectsPipeline();
                initializeDataMigration();
            }, 100);
        }
    };
});

// Generate Executive Report
async function generateExecutiveReport() {
    showNotification('Generando reporte ejecutivo...', 'info');
    
    try {
        // Obtener datos para el reporte
        const [heroKPIs, dealFunnel, topDeals, countryData] = await Promise.all([
            axios.get('/api/executive/hero-kpis'),
            axios.get('/api/executive/deal-funnel'), 
            axios.get('/api/executive/top-deals-co2'),
            axios.get('/api/financials/by-country')
        ]);
        
        // Simular generación de PDF (en producción usarías jsPDF o similar)
        const reportData = {
            date: new Date().toLocaleDateString('es-ES'),
            heroKPIs: heroKPIs.data,
            dealFunnel: dealFunnel.data,
            topDeals: topDeals.data.slice(0, 10),
            countryData: countryData.data
        };
        
        // Crear contenido del reporte
        let reportHTML = `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h1 style="color: #1e40af;">Reporte Ejecutivo - Cortex Energy</h1>
            <p><strong>Fecha:</strong> ${reportData.date}</p>
            
            <h2>KPIs Principales</h2>
            <ul>
                <li>Proyectos Totales: ${reportData.heroKPIs.total_projects}</li>
                <li>MW Ajustados por Riesgo: ${(reportData.heroKPIs.risk_adj_mw || 0).toFixed(0)} MW</li>
                <li>CAPEX Ajustado por Riesgo: $${((reportData.heroKPIs.risk_adj_capex || 0) / 1000000).toFixed(0)}M</li>
                <li>CO₂ Ahorrado/Año: ${((reportData.heroKPIs.risk_adj_co2_yr || 0) / 1000000).toFixed(1)}M tCO₂</li>
            </ul>
            
            <h2>Top 5 Proyectos por CO₂</h2>
            <ol>
        `;
        
        reportData.topDeals.slice(0, 5).forEach(deal => {
            reportHTML += `<li>${deal.project_name} - ${(deal.co2_savings_25y / 1000000).toFixed(1)}M tCO₂ (${deal.country})</li>`;
        });
        
        reportHTML += '</ol></div>';
        
        // Abrir en nueva ventana para imprimir/descargar
        const reportWindow = window.open('', '_blank');
        reportWindow.document.write(reportHTML);
        reportWindow.document.title = `Reporte Ejecutivo Cortex Energy - ${reportData.date}`;
        
        // Autoprint después de cargar
        setTimeout(() => {
            reportWindow.print();
        }, 500);
        
        showSuccess('Reporte ejecutivo generado. Se abrió en nueva ventana.');
        
    } catch (error) {
        console.error('Error generating executive report:', error);
        showError('Error generando reporte ejecutivo: ' + error.message);
    }
}

// Enhanced Synchronization Functions
async function syncSheetsEnhanced() {
    console.log('🔄 Starting enhanced synchronization...');
    
    try {
        // Show loading notification
        showLoading('Ejecutando sincronización avanzada...');
        
        // Call enhanced sync endpoint
        const response = await axios.post('/api/sheets/sync-enhanced', {
            force: false
        });
        
        const results = response.data;
        
        if (results.success) {
            // Show detailed success message
            const message = `
                <div class="space-y-2">
                    <div class="font-semibold text-green-800">✅ Sincronización Completada</div>
                    <div class="text-sm">
                        <div>📊 Procesados: ${results.results.total_processed} registros</div>
                        <div>⏱️ Duración: ${(results.results.duration_ms / 1000).toFixed(2)}s</div>
                        <div>🎯 Tasa de éxito: ${results.results.success_rate}%</div>
                        <div>📈 Consistencia: ${results.results.data_consistency.overall_score}%</div>
                    </div>
                </div>
            `;
            
            showSuccess(message);
            
            // Show recommendations if any
            if (results.results.recommendations && results.results.recommendations.length > 0) {
                setTimeout(() => {
                    showSyncRecommendations(results.results.recommendations);
                }, 2000);
            }
            
            // Refresh current section data
            refreshCurrentSection();
            
        } else {
            showError(`Sincronización falló: ${results.message}`);
            
            if (results.results && results.results.recommendations) {
                setTimeout(() => {
                    showSyncRecommendations(results.results.recommendations);
                }, 1000);
            }
        }
        
    } catch (error) {
        console.error('Enhanced sync error:', error);
        showError('Error en sincronización avanzada: ' + (error.response?.data?.details || error.message));
    }
}

function showSyncRecommendations(recommendations) {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
    
    modal.innerHTML = `
        <div class="bg-white rounded-lg p-6 max-w-2xl max-h-96 overflow-y-auto">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-bold text-gray-900">
                    <i class="fas fa-lightbulb text-yellow-500 mr-2"></i>
                    Recomendaciones de Sincronización
                </h3>
                <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-600">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <div class="space-y-3">
                ${recommendations.map(rec => `
                    <div class="flex items-start p-3 rounded-lg ${getRecommendationStyle(rec.type)}">
                        <i class="fas ${getRecommendationIcon(rec.type)} mr-3 mt-1"></i>
                        <div>
                            <div class="font-medium">${rec.sheet ? `[${rec.sheet}]` : ''} ${rec.message}</div>
                            ${rec.errors && rec.errors.length > 0 ? `
                                <div class="text-xs mt-2 space-y-1">
                                    ${rec.errors.slice(0, 3).map(err => `<div>• ${err}</div>`).join('')}
                                    ${rec.errors.length > 3 ? `<div>• ... y ${rec.errors.length - 3} más</div>` : ''}
                                </div>
                            ` : ''}
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    document.body.appendChild(modal);
}

function getRecommendationStyle(type) {
    switch (type) {
        case 'success': return 'bg-green-50 border border-green-200 text-green-800';
        case 'warning': return 'bg-yellow-50 border border-yellow-200 text-yellow-800';
        case 'error': return 'bg-red-50 border border-red-200 text-red-800';
        case 'info': return 'bg-blue-50 border border-blue-200 text-blue-800';
        default: return 'bg-gray-50 border border-gray-200 text-gray-800';
    }
}

function getRecommendationIcon(type) {
    switch (type) {
        case 'success': return 'fa-check-circle text-green-500';
        case 'warning': return 'fa-exclamation-triangle text-yellow-500';
        case 'error': return 'fa-times-circle text-red-500';
        case 'info': return 'fa-info-circle text-blue-500';
        default: return 'fa-info-circle text-gray-500';
    }
}

async function getSyncStatus() {
    try {
        const response = await axios.get('/api/sheets/sync-status');
        return response.data;
    } catch (error) {
        console.error('Error getting sync status:', error);
        return null;
    }
}

function refreshCurrentSection() {
    // Determine current section and refresh its data
    const currentSection = getCurrentSection();
    
    switch (currentSection) {
        case 'executive':
            if (typeof initializeMcKinseyExecutiveView === 'function') {
                initializeMcKinseyExecutiveView();
            }
            break;
        case 'pipeline':
            if (typeof initializePipelineDeepDive === 'function') {
                initializePipelineDeepDive();
            }
            break;
        case 'milestones':
            if (typeof initializeMilestonesRTB === 'function') {
                initializeMilestonesRTB();
            }
            break;
        case 'financials':
            if (typeof initializeFinancials === 'function') {
                initializeFinancials();
            }
            break;
        case 'dataroom':
            if (typeof initializeDataRoom === 'function') {
                initializeDataRoom();
            }
            break;
        default:
            if (typeof loadDashboardData === 'function') {
                loadDashboardData();
            }
    }
}

function getCurrentSection() {
    const sections = ['dashboard', 'executive', 'pipeline', 'milestones', 'financials', 'dataroom'];
    for (const section of sections) {
        const element = document.getElementById(`${section}-section`);
        if (element && !element.classList.contains('hidden')) {
            return section;
        }
    }
    return 'dashboard';
}

// Make functions globally available
window.generateExecutiveReport = generateExecutiveReport;
window.showSection = showSection;
window.updateNavigation = updateNavigation;
window.loadDashboardData = loadDashboardData;
window.syncSheetsEnhanced = syncSheetsEnhanced;
window.getSyncStatus = getSyncStatus;