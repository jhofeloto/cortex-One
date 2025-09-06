// McKinsey-Style Executive Dashboard
// Implementa Pyramid Principle + MECE Framework + Executive Storytelling

let mcKinseyCharts = {};
let executiveData = {};
let filterOptions = {};
let currentFilters = {
    technology: 'all',
    country: 'all',
    status: 'all',
    scale: 'all',
    rtb_range: 'all',
    priority: 'all'
};

// ==============================================================================
// MÓDULO 1: EXECUTIVE SUMMARY & KEY INSIGHTS (Pyramid Principle)
// ==============================================================================

async function initializeMcKinseyExecutiveView() {
    console.log('🚀 Initializing McKinsey Executive View...');
    
    // Verificar que Chart.js esté disponible
    if (typeof Chart === 'undefined') {
        console.error('❌ Chart.js not loaded! Charts will not render.');
        return;
    }
    
    console.log('✅ Chart.js is available');
    
    try {
        // Cargar datos primero
        await loadExecutiveInsights();
        
        // Pequeña pausa para asegurar que los elementos DOM estén disponibles
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Cargar gráficos en paralelo
        await Promise.all([
            loadStrategicOptions(),  
            loadValueCreationWaterfall(),
            loadRiskReturnMatrix(),
            loadGeographicDiversification(),
            loadPortfolioOptimization(),
            // Cargar gráficos legacy que estaban en blanco
            loadLegacyDealFunnel(),
            loadLegacyCountryMap(),
            loadLegacyTopDeals(),
            loadLegacyCapexBudget()
        ]);

        console.log('✅ McKinsey Executive View initialized successfully');
        
        // Load filters after charts
        await loadExecutiveFilters();
        
        // Trigger insights generation after data load
        setTimeout(() => {
            generateExecutiveInsights();
        }, 500);
        
    } catch (error) {
        console.error('❌ Error initializing McKinsey Executive View:', error);
    }
}

// ==============================================================================
// EXECUTIVE INSIGHTS & RECOMMENDATIONS (So What?)
// ==============================================================================

async function loadExecutiveInsights() {
    try {
        const [stats, funnel, deals] = await Promise.all([
            axios.get('/api/multi-sheets/executive/stats'),
            axios.get('/api/multi-sheets/executive/deal-funnel'),
            axios.get('/api/multi-sheets/executive/top-deals')
        ]);
        
        executiveData = {
            stats: stats.data,
            funnel: funnel.data,
            deals: deals.data
        };

        updateExecutiveKPIs(executiveData.stats);
        
    } catch (error) {
        console.error('Error loading executive insights:', error);
    }
}

function updateExecutiveKPIs(data) {
    // Hero KPIs con formato McKinsey
    const elements = {
        'mckinsey-total-value': {
            value: data.total_capex || 0,
            format: (v) => `$${(v/1000000000).toFixed(1)}B`,
            label: 'Total Portfolio Value'
        },
        'mckinsey-portfolio-size': {
            value: data.total_projects || 0,
            format: (v) => `${v}`,
            label: 'Active Projects'
        },
        'mckinsey-capacity': {
            value: data.total_mw || 0,
            format: (v) => `${Math.round(v).toLocaleString()} MW`,
            label: 'Installed Capacity'
        },
        'mckinsey-co2-impact': {
            value: data.total_co2_savings || 0,
            format: (v) => `${(v/1000000).toFixed(1)}M`,
            label: 'CO₂ Impact (tCO₂/25y)'
        },
        'mckinsey-portfolio-maturity': {
            value: data.avg_pipeline_percentage || 0,
            format: (v) => `${v.toFixed(0)}%`,
            label: 'Portfolio Maturity'
        },
        'mckinsey-near-term-returns': {
            value: data.rtb_next_90_days || 0,
            format: (v) => `${v}`,
            label: 'Ready-to-Build (90d)'
        }
    };

    Object.entries(elements).forEach(([id, config]) => {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = config.format(config.value);
        }
    });
}

// ==============================================================================
// STRATEGIC OPTIONS MATRIX (BCG-Style)
// ==============================================================================

async function loadStrategicOptions() {
    try {
        console.log('🔍 Loading Strategic Options Matrix...');
        
        if (!executiveData.deals) {
            console.warn('⚠️ No deals data available for Strategic Options');
            return;
        }
        
        const ctx = document.getElementById('strategic-options-chart');
        if (!ctx) {
            console.warn('⚠️ Strategic options canvas element not found');
            return;
        }
        
        console.log(`📊 Processing ${executiveData.deals.length} deals for strategic matrix`);

        // Preparar datos para matriz estratégica
        const strategicData = executiveData.deals.slice(0, 15).map(deal => ({
            x: deal.capex / deal.mw, // CAPEX per MW (Investment Intensity)
            y: deal.co2_savings_25y / deal.capex * 1000000, // CO2 efficiency
            r: deal.mw / 10, // Bubble size based on capacity
            label: deal.project_name,
            country: deal.country,
            technology: deal.technology,
            status: deal.status
        }));

        // Definir cuadrantes estratégicos
        const avgCapexPerMW = strategicData.reduce((sum, d) => sum + d.x, 0) / strategicData.length;
        const avgCO2Efficiency = strategicData.reduce((sum, d) => sum + d.y, 0) / strategicData.length;

        if (mcKinseyCharts.strategicOptions) {
            mcKinseyCharts.strategicOptions.destroy();
        }

        mcKinseyCharts.strategicOptions = new Chart(ctx, {
            type: 'bubble',
            data: {
                datasets: [{
                    label: 'Strategic Projects',
                    data: strategicData,
                    backgroundColor: function(context) {
                        const dataIndex = context.dataIndex;
                        if (dataIndex === undefined || !strategicData[dataIndex]) return 'rgba(108, 117, 125, 0.7)';
                        
                        const data = strategicData[dataIndex];
                        // Color coding based on strategic quadrants
                        if (data.x > avgCapexPerMW && data.y > avgCO2Efficiency) return 'rgba(220, 53, 69, 0.7)'; // High Cost, High Impact
                        if (data.x < avgCapexPerMW && data.y > avgCO2Efficiency) return 'rgba(40, 167, 69, 0.7)'; // Low Cost, High Impact (STARS)
                        if (data.x < avgCapexPerMW && data.y < avgCO2Efficiency) return 'rgba(255, 193, 7, 0.7)'; // Low Cost, Low Impact
                        return 'rgba(108, 117, 125, 0.7)'; // High Cost, Low Impact (DIVEST)
                    },
                    borderColor: function(context) {
                        const dataIndex = context.dataIndex;
                        if (dataIndex === undefined || !strategicData[dataIndex]) return 'rgba(108, 117, 125, 1)';
                        
                        const data = strategicData[dataIndex];
                        if (data.x > avgCapexPerMW && data.y > avgCO2Efficiency) return 'rgba(220, 53, 69, 1)';
                        if (data.x < avgCapexPerMW && data.y > avgCO2Efficiency) return 'rgba(40, 167, 69, 1)';
                        if (data.x < avgCapexPerMW && data.y < avgCO2Efficiency) return 'rgba(255, 193, 7, 1)';
                        return 'rgba(108, 117, 125, 1)';
                    },
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'Strategic Options Matrix: Investment Intensity vs CO₂ Efficiency',
                        font: { size: 14, weight: 'bold' }
                    },
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const data = context.raw;
                                return [
                                    `${data.label}`,
                                    `Country: ${data.country}`,
                                    `Technology: ${data.technology}`,
                                    `CAPEX/MW: $${data.x.toLocaleString()}`,
                                    `CO₂ Efficiency: ${data.y.toFixed(2)}`,
                                    `Capacity: ${(data.r * 10).toFixed(0)} MW`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: { 
                            display: true, 
                            text: 'Investment Intensity (CAPEX per MW)',
                            font: { weight: 'bold' }
                        },
                        grid: { 
                            color: function(context) {
                                if (context.tick.value === Math.round(avgCapexPerMW)) {
                                    return 'rgba(220, 53, 69, 0.5)';
                                }
                                return 'rgba(0, 0, 0, 0.1)';
                            }
                        }
                    },
                    y: {
                        title: { 
                            display: true, 
                            text: 'CO₂ Efficiency (tCO₂ per $ invested)',
                            font: { weight: 'bold' }
                        },
                        grid: { 
                            color: function(context) {
                                if (Math.abs(context.tick.value - avgCO2Efficiency) < 0.01) {
                                    return 'rgba(220, 53, 69, 0.5)';
                                }
                                return 'rgba(0, 0, 0, 0.1)';
                            }
                        }
                    }
                }
            }
        });

        console.log('✅ Strategic Options Matrix loaded successfully');
        
    } catch (error) {
        console.error('❌ Error loading strategic options:', error);
    }
}

// ==============================================================================
// VALUE CREATION WATERFALL (McKinsey Waterfall Chart)
// ==============================================================================

async function loadValueCreationWaterfall() {
    try {
        console.log('🔍 Loading Value Creation Waterfall...');
        
        if (!executiveData.funnel) {
            console.warn('⚠️ No funnel data available for Value Waterfall');
            return;
        }
        
        const ctx = document.getElementById('value-waterfall-chart');
        if (!ctx) {
            console.warn('⚠️ Value waterfall canvas element not found');
            return;
        }
        
        console.log(`📊 Processing ${executiveData.funnel.length} stages for waterfall`);

        // Calcular waterfall de creación de valor
        const waterfallData = [];
        let cumulative = 0;

        executiveData.funnel.forEach((stage, index) => {
            const value = stage.total_mw;
            waterfallData.push({
                label: stage.status_en,
                value: value,
                cumulative: cumulative + value,
                projects: stage.project_count,
                percentage: stage.percentage
            });
            cumulative += value;
        });

        if (mcKinseyCharts.valueWaterfall) {
            mcKinseyCharts.valueWaterfall.destroy();
        }

        mcKinseyCharts.valueWaterfall = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: waterfallData.map(d => d.label),
                datasets: [{
                    label: 'Capacity (MW)',
                    data: waterfallData.map(d => d.value),
                    backgroundColor: [
                        'rgba(13, 110, 253, 0.8)',   // Pipeline - Blue
                        'rgba(255, 193, 7, 0.8)',    // Development - Yellow
                        'rgba(255, 102, 0, 0.8)',    // RTB - Orange  
                        'rgba(40, 167, 69, 0.8)'     // Construction - Green
                    ],
                    borderColor: [
                        'rgba(13, 110, 253, 1)',
                        'rgba(255, 193, 7, 1)',
                        'rgba(255, 102, 0, 1)',
                        'rgba(40, 167, 69, 1)'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'Portfolio Progression: Value Creation Waterfall',
                        font: { size: 14, weight: 'bold' }
                    },
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const data = waterfallData[context.dataIndex];
                                return [
                                    `Stage: ${data.label}`,
                                    `Capacity: ${data.value.toFixed(0)} MW`,
                                    `Projects: ${data.projects}`,
                                    `% of Portfolio: ${data.percentage.toFixed(1)}%`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Capacity (MW)',
                            font: { weight: 'bold' }
                        }
                    },
                    x: {
                        title: {
                            display: true,
                            text: 'Portfolio Stage',
                            font: { weight: 'bold' }
                        }
                    }
                }
            }
        });

        console.log('✅ Value Creation Waterfall loaded successfully');
        
    } catch (error) {
        console.error('❌ Error loading value waterfall:', error);
    }
}

// ==============================================================================
// RISK-RETURN MATRIX (Investment Decision Framework)
// ==============================================================================

async function loadRiskReturnMatrix() {
    try {
        if (!executiveData.deals) return;
        
        const ctx = document.getElementById('risk-return-chart');
        if (!ctx) return;

        // Calcular métricas de riesgo-retorno
        const riskReturnData = executiveData.deals.slice(0, 20).map(deal => {
            // Risk proxy: RTB days + country risk + technology maturity
            const countryRisk = getCountryRiskScore(deal.country);
            const techRisk = getTechnologyRiskScore(deal.technology);
            const timeRisk = Math.min(deal.rtb_days / 365, 3); // Normalize to 0-3 years
            
            const riskScore = (countryRisk + techRisk + timeRisk) / 3;
            
            // Return proxy: CO2 efficiency per dollar invested
            const returnScore = deal.co2_savings_25y / deal.capex * 1000000;
            
            return {
                x: riskScore,
                y: returnScore,
                r: deal.mw / 15, // Bubble size
                label: deal.project_name,
                country: deal.country,
                technology: deal.technology,
                capex: deal.capex,
                co2: deal.co2_savings_25y
            };
        });

        if (mcKinseyCharts.riskReturn) {
            mcKinseyCharts.riskReturn.destroy();
        }

        mcKinseyCharts.riskReturn = new Chart(ctx, {
            type: 'bubble',
            data: {
                datasets: [{
                    label: 'Investment Opportunities',
                    data: riskReturnData,
                    backgroundColor: function(context) {
                        const dataIndex = context.dataIndex;
                        if (dataIndex === undefined || !riskReturnData[dataIndex]) return 'rgba(108, 117, 125, 0.7)';
                        
                        const data = riskReturnData[dataIndex];
                        // Color by risk-return quadrant
                        if (data.x < 1.5 && data.y > 30) return 'rgba(40, 167, 69, 0.7)'; // Low risk, high return
                        if (data.x < 1.5 && data.y <= 30) return 'rgba(255, 193, 7, 0.7)'; // Low risk, low return
                        if (data.x >= 1.5 && data.y > 30) return 'rgba(255, 102, 0, 0.7)'; // High risk, high return
                        return 'rgba(220, 53, 69, 0.7)'; // High risk, low return
                    }
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'Investment Decision Matrix: Risk vs Return Profile',
                        font: { size: 14, weight: 'bold' }
                    },
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const data = context.raw;
                                return [
                                    `${data.label}`,
                                    `Country: ${data.country}`,
                                    `Risk Score: ${data.x.toFixed(2)}`,
                                    `Return Score: ${data.y.toFixed(2)}`,
                                    `CAPEX: $${(data.capex/1000000).toFixed(0)}M`,
                                    `CO₂ Impact: ${(data.co2/1000000).toFixed(1)}M tCO₂`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'Risk Score (0=Low, 3=High)' },
                        min: 0,
                        max: 3
                    },
                    y: {
                        title: { display: true, text: 'Return Efficiency (tCO₂ per $M invested)' },
                        beginAtZero: true
                    }
                }
            }
        });

    } catch (error) {
        console.error('Error loading risk-return matrix:', error);
    }
}

// ==============================================================================
// GEOGRAPHIC DIVERSIFICATION HEATMAP
// ==============================================================================

async function loadGeographicDiversification() {
    try {
        if (!executiveData.deals) return;
        
        const ctx = document.getElementById('geographic-diversification-chart');
        if (!ctx) return;

        // Aggregate by country
        const countryData = {};
        executiveData.deals.forEach(deal => {
            if (!countryData[deal.country]) {
                countryData[deal.country] = {
                    projects: 0,
                    totalCapex: 0,
                    totalMW: 0,
                    totalCO2: 0
                };
            }
            countryData[deal.country].projects++;
            countryData[deal.country].totalCapex += deal.capex;
            countryData[deal.country].totalMW += deal.mw;
            countryData[deal.country].totalCO2 += deal.co2_savings_25y;
        });

        const countries = Object.keys(countryData).sort();
        const chartData = countries.map(country => ({
            country,
            ...countryData[country],
            concentration: countryData[country].totalCapex / executiveData.stats.total_capex * 100
        }));

        if (mcKinseyCharts.geoDiversification) {
            mcKinseyCharts.geoDiversification.destroy();
        }

        mcKinseyCharts.geoDiversification = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: chartData.map(d => d.country),
                datasets: [{
                    data: chartData.map(d => d.concentration),
                    backgroundColor: [
                        'rgba(13, 110, 253, 0.8)',
                        'rgba(40, 167, 69, 0.8)',
                        'rgba(255, 193, 7, 0.8)',
                        'rgba(255, 102, 0, 0.8)',
                        'rgba(220, 53, 69, 0.8)',
                        'rgba(108, 117, 125, 0.8)'
                    ],
                    borderWidth: 3,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'Geographic Diversification: Portfolio Concentration Risk',
                        font: { size: 14, weight: 'bold' }
                    },
                    legend: {
                        position: 'right',
                        labels: {
                            generateLabels: function(chart) {
                                const data = chart.data;
                                return data.labels.map((label, i) => ({
                                    text: `${label} (${data.datasets[0].data[i].toFixed(1)}%)`,
                                    fillStyle: data.datasets[0].backgroundColor[i],
                                    index: i
                                }));
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const data = chartData[context.dataIndex];
                                return [
                                    `${data.country}`,
                                    `Portfolio Share: ${data.concentration.toFixed(1)}%`,
                                    `Projects: ${data.projects}`,
                                    `Total CAPEX: $${(data.totalCapex/1000000).toFixed(0)}M`,
                                    `Capacity: ${data.totalMW.toFixed(0)} MW`,
                                    `CO₂ Impact: ${(data.totalCO2/1000000).toFixed(1)}M tCO₂`
                                ];
                            }
                        }
                    }
                }
            }
        });

    } catch (error) {
        console.error('Error loading geographic diversification:', error);
    }
}

// ==============================================================================
// PORTFOLIO OPTIMIZATION & RECOMMENDATIONS
// ==============================================================================

async function loadPortfolioOptimization() {
    try {
        // This will be loaded from additional endpoints or calculated
        console.log('Portfolio optimization analysis loaded');
    } catch (error) {
        console.error('Error loading portfolio optimization:', error);
    }
}

// ==============================================================================
// EXECUTIVE INSIGHTS GENERATION (McKinsey "So What?")
// ==============================================================================

function generateExecutiveInsights() {
    if (!executiveData.stats || !executiveData.funnel || !executiveData.deals) return;
    
    const insights = [];
    
    // Portfolio maturity insight
    const maturityScore = executiveData.stats.avg_pipeline_percentage;
    if (maturityScore < 50) {
        insights.push({
            type: 'warning',
            title: 'Portfolio Maturity Risk',
            insight: `Portfolio is ${maturityScore.toFixed(0)}% mature - consider accelerating development pipeline`,
            action: 'Increase resource allocation to RTB-stage projects'
        });
    } else if (maturityScore > 75) {
        insights.push({
            type: 'success',
            title: 'Strong Portfolio Momentum',
            insight: `${maturityScore.toFixed(0)}% portfolio maturity indicates strong execution capability`,
            action: 'Opportunity to expand portfolio with new acquisitions'
        });
    }
    
    // Concentration risk
    const countryConcentration = calculateConcentrationRisk();
    if (countryConcentration.maxShare > 60) {
        insights.push({
            type: 'caution',
            title: 'Geographic Concentration Risk',
            insight: `${countryConcentration.maxShare.toFixed(0)}% concentrated in ${countryConcentration.maxCountry}`,
            action: 'Diversify into new geographic markets to reduce country risk'
        });
    }
    
    // Capital efficiency
    const avgCapexPerMW = executiveData.stats.total_capex / executiveData.stats.total_mw;
    const benchmarkCapexPerMW = 1200000; // Industry benchmark
    if (avgCapexPerMW > benchmarkCapexPerMW * 1.2) {
        insights.push({
            type: 'warning',
            title: 'Capital Efficiency Opportunity',
            insight: `CAPEX/MW ${((avgCapexPerMW/benchmarkCapexPerMW - 1) * 100).toFixed(0)}% above industry benchmark`,
            action: 'Review technology selection and procurement strategies'
        });
    }
    
    // CO2 impact optimization
    const co2PerDollar = executiveData.stats.total_co2_savings / executiveData.stats.total_capex * 1000000;
    insights.push({
        type: 'info',
        title: 'ESG Impact Metrics',
        insight: `Portfolio generating ${co2PerDollar.toFixed(1)} tCO₂ savings per $M invested`,
        action: 'Benchmark against industry ESG targets and adjust allocation'
    });
    
    displayExecutiveInsights(insights);
}

function calculateConcentrationRisk() {
    const countryExposure = {};
    let totalCapex = 0;
    
    executiveData.deals.forEach(deal => {
        if (!countryExposure[deal.country]) countryExposure[deal.country] = 0;
        countryExposure[deal.country] += deal.capex;
        totalCapex += deal.capex;
    });
    
    let maxShare = 0;
    let maxCountry = '';
    
    Object.entries(countryExposure).forEach(([country, capex]) => {
        const share = capex / totalCapex * 100;
        if (share > maxShare) {
            maxShare = share;
            maxCountry = country;
        }
    });
    
    return { maxShare, maxCountry };
}

function displayExecutiveInsights(insights) {
    const container = document.getElementById('executive-insights-container');
    if (!container) return;
    
    const insightsHTML = insights.map(insight => `
        <div class="bg-white rounded-lg p-4 border-l-4 ${getInsightBorderColor(insight.type)} shadow-sm mb-3">
            <div class="flex items-start">
                <div class="flex-shrink-0">
                    <i class="fas ${getInsightIcon(insight.type)} ${getInsightTextColor(insight.type)} text-lg"></i>
                </div>
                <div class="ml-3 flex-1">
                    <h4 class="text-sm font-medium text-gray-900">${insight.title}</h4>
                    <p class="text-sm text-gray-700 mt-1">${insight.insight}</p>
                    <p class="text-xs text-blue-600 mt-2 font-medium">→ ${insight.action}</p>
                </div>
            </div>
        </div>
    `).join('');
    
    container.innerHTML = insightsHTML;
}

// ==============================================================================
// HELPER FUNCTIONS
// ==============================================================================

function getCountryRiskScore(country) {
    const countryRisk = {
        'Colombia': 0.8,
        'Ecuador': 1.2,
        'Chile': 0.6,
        'Peru': 1.0,
        'Brazil': 0.9
    };
    return countryRisk[country] || 1.0;
}

function getTechnologyRiskScore(technology) {
    const techRisk = {
        'solar': 0.5,
        'wind': 0.7,
        'hydro': 1.0,
        'storage': 1.2
    };
    return techRisk[technology] || 0.8;
}

function getInsightBorderColor(type) {
    const colors = {
        'success': 'border-green-500',
        'warning': 'border-yellow-500',
        'caution': 'border-orange-500',
        'info': 'border-blue-500'
    };
    return colors[type] || 'border-gray-500';
}

function getInsightTextColor(type) {
    const colors = {
        'success': 'text-green-600',
        'warning': 'text-yellow-600',
        'caution': 'text-orange-600',
        'info': 'text-blue-600'
    };
    return colors[type] || 'text-gray-600';
}

function getInsightIcon(type) {
    const icons = {
        'success': 'fa-check-circle',
        'warning': 'fa-exclamation-triangle',
        'caution': 'fa-exclamation-circle',
        'info': 'fa-info-circle'
    };
    return icons[type] || 'fa-info-circle';
}

// ==============================================================================
// LEGACY CHARTS INTEGRATION (Deal Funnel, Country Map, Top Deals, CAPEX Budget)
// ==============================================================================

async function loadLegacyDealFunnel() {
    try {
        console.log('🔍 Loading Legacy Deal Funnel...');
        
        const ctx = document.getElementById('dealFunnelChart');
        if (!ctx) {
            console.warn('⚠️ Deal Funnel canvas element not found');
            return;
        }
        
        if (!executiveData.funnel) {
            console.warn('⚠️ No funnel data available');
            return;
        }

        const data = executiveData.funnel;
        
        if (mcKinseyCharts.dealFunnel) {
            mcKinseyCharts.dealFunnel.destroy();
        }
        
        const labels = data.map(item => item.status_en);
        const percentages = data.map(item => item.percentage);
        const mwData = data.map(item => item.total_mw);
        
        mcKinseyCharts.dealFunnel = new Chart(ctx, {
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
        
        console.log('✅ Legacy Deal Funnel loaded successfully');
        
    } catch (error) {
        console.error('❌ Error loading Legacy Deal Funnel:', error);
    }
}

async function loadLegacyCountryMap() {
    try {
        console.log('🔍 Loading Legacy Country Map...');
        
        const ctx = document.getElementById('countryMapChart');
        if (!ctx) {
            console.warn('⚠️ Country Map canvas element not found');
            return;
        }
        
        const response = await axios.get('/api/financials/by-country');
        const data = response.data;
        
        if (mcKinseyCharts.countryMap) {
            mcKinseyCharts.countryMap.destroy();
        }
        
        const countries = data.map(item => item.country);
        const mwData = data.map(item => item.total_capex / 1000000); // CAPEX in millions
        const projectCounts = data.map(item => item.project_count);
        
        mcKinseyCharts.countryMap = new Chart(ctx, {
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
        
        console.log('✅ Legacy Country Map loaded successfully');
        
    } catch (error) {
        console.error('❌ Error loading Legacy Country Map:', error);
    }
}

async function loadLegacyTopDeals() {
    try {
        console.log('🔍 Loading Legacy Top Deals...');
        
        const container = document.getElementById('top-deals-list');
        if (!container) {
            console.warn('⚠️ Top Deals container element not found');
            return;
        }
        
        if (!executiveData.deals) {
            console.warn('⚠️ No deals data available');
            return;
        }

        const data = executiveData.deals;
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
                    <span class="px-2 py-1 text-xs font-medium rounded-full ${statusColors[deal.status] || 'bg-gray-100 text-gray-800'}">
                        ${deal.status}
                    </span>
                </div>
                
                <div class="grid grid-cols-2 gap-3 mb-3">
                    <div>
                        <div class="text-xs text-gray-500">CO₂ 25 años</div>
                        <div class="font-semibold text-sm">${(deal.co2_savings_25y / 1000000).toFixed(1)}M tCO₂</div>
                    </div>
                    <div>
                        <div class="text-xs text-gray-500">CAPEX</div>
                        <div class="font-semibold text-sm">$${(deal.capex / 1000000).toFixed(0)}M</div>
                    </div>
                    <div>
                        <div class="text-xs text-gray-500">Capacidad</div>
                        <div class="font-semibold text-sm">${deal.mw} MW</div>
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
        
        console.log('✅ Legacy Top Deals loaded successfully');
        
    } catch (error) {
        console.error('❌ Error loading Legacy Top Deals:', error);
    }
}

async function loadLegacyCapexBudget() {
    try {
        console.log('🔍 Loading Legacy CAPEX vs Budget...');
        
        const ctx = document.getElementById('capexBudgetChart');
        if (!ctx) {
            console.warn('⚠️ CAPEX Budget canvas element not found');
            return;
        }
        
        const response = await axios.get('/api/executive/capex-budget');
        const data = response.data;
        
        if (mcKinseyCharts.capexBudget) {
            mcKinseyCharts.capexBudget.destroy();
        }
        
        const labels = data.map(item => item.project_name.substring(0, 15) + '...');
        const actualData = data.map(item => item.actual_capex / 1000000); // Millions
        const budgetData = data.map(item => item.budget_target / 1000000); // Millions
        
        mcKinseyCharts.capexBudget = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'CAPEX Real',
                        data: actualData,
                        backgroundColor: 'rgba(220, 53, 69, 0.8)',
                        borderColor: 'rgba(220, 53, 69, 1)',
                        borderWidth: 1
                    },
                    {
                        label: 'Presupuesto',
                        data: budgetData,
                        backgroundColor: 'rgba(13, 110, 253, 0.8)',
                        borderColor: 'rgba(13, 110, 253, 1)',
                        borderWidth: 1
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: 'CAPEX Real vs Presupuesto ($M)',
                        font: { size: 14, weight: 'bold' }
                    },
                    legend: {
                        position: 'top'
                    },
                    tooltip: {
                        callbacks: {
                            afterBody: function(context) {
                                const index = context[0].dataIndex;
                                const item = data[index];
                                const variance = item.variance_pct;
                                return [`Variación: ${variance > 0 ? '+' : ''}${variance.toFixed(1)}%`];
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'CAPEX (Millones USD)'
                        }
                    },
                    x: {
                        ticks: {
                            maxRotation: 45,
                            minRotation: 45
                        }
                    }
                }
            }
        });
        
        console.log('✅ Legacy CAPEX vs Budget loaded successfully');
        
    } catch (error) {
        console.error('❌ Error loading Legacy CAPEX vs Budget:', error);
    }
}

// ==============================================================================
// EXECUTIVE FILTERS MODULE
// ==============================================================================

async function loadExecutiveFilters() {
    console.log('🔍 Loading executive filter options...');
    
    try {
        const response = await axios.get('/api/executive/filters');
        filterOptions = response.data;
        
        console.log('✅ Filter options loaded:', filterOptions);
        
        // Populate filter dropdowns
        populateFilterDropdown('filter-technology', filterOptions.technologies, 'All Technologies');
        populateFilterDropdown('filter-country', filterOptions.countries, 'All Countries');
        populateFilterDropdown('filter-status', filterOptions.statuses, 'All Statuses');
        populateFilterDropdown('filter-scale', filterOptions.scales, 'All Scales');
        populateFilterDropdown('filter-priority', filterOptions.priorities, 'All Priorities');
        populateRTBDropdown('filter-rtb', filterOptions.rtbRanges);
        
        updateFilterStatus();
        
        // Load filters from URL if present
        loadFiltersFromURL();
        
    } catch (error) {
        console.error('❌ Error loading filter options:', error);
    }
}

function populateFilterDropdown(elementId, options, defaultText) {
    const select = document.getElementById(elementId);
    if (!select) return;
    
    // Clear existing options except the first one
    select.innerHTML = `<option value="all">${defaultText}</option>`;
    
    // Add options from API
    options.forEach(option => {
        if (option) {
            const optionElement = document.createElement('option');
            optionElement.value = option;
            optionElement.textContent = option;
            select.appendChild(optionElement);
        }
    });
    
    // Add event listener for auto-apply
    select.removeEventListener('change', autoApplyFilters); // Remove existing listener
    select.addEventListener('change', autoApplyFilters);
}

function autoApplyFilters() {
    // Small delay to ensure UI is updated
    setTimeout(() => {
        applyExecutiveFilters();
    }, 100);
}

function populateRTBDropdown(elementId, ranges) {
    const select = document.getElementById(elementId);
    if (!select) return;
    
    select.innerHTML = '<option value="all">All RTB Ranges</option>';
    
    ranges.forEach(range => {
        const option = document.createElement('option');
        option.value = range.value;
        option.textContent = range.label;
        select.appendChild(option);
    });
    
    // Add event listener for auto-apply
    select.removeEventListener('change', autoApplyFilters);
    select.addEventListener('change', autoApplyFilters);
}

async function applyExecutiveFilters() {
    console.log('🔍 Applying executive filters...');
    
    // Get current filter values
    currentFilters = {
        technology: document.getElementById('filter-technology')?.value || 'all',
        country: document.getElementById('filter-country')?.value || 'all',
        status: document.getElementById('filter-status')?.value || 'all',
        scale: document.getElementById('filter-scale')?.value || 'all',
        rtb_range: document.getElementById('filter-rtb')?.value || 'all',
        priority: document.getElementById('filter-priority')?.value || 'all'
    };
    
    console.log('Applied filters:', currentFilters);
    
    try {
        // Show loading state
        updateFilterStatus('Applying filters...', true);
        
        // Build query parameters
        const params = new URLSearchParams();
        Object.entries(currentFilters).forEach(([key, value]) => {
            if (value !== 'all') {
                params.append(key, value);
            }
        });
        
        // Fetch filtered data
        const response = await axios.get('/api/executive/filtered-data?' + params.toString());
        const filteredData = response.data;
        
        console.log('✅ Filtered data received:', filteredData);
        
        // Update executive data with filtered results
        if (filteredData.stats) executiveData.stats = filteredData.stats;
        if (filteredData.funnel) executiveData.funnel = filteredData.funnel;
        if (filteredData.deals) executiveData.deals = filteredData.deals; // Now using correct 'deals' field
        
        // Update KPIs with filtered data
        if (filteredData.stats) {
            updateExecutiveKPIs(filteredData.stats);
        }
        
        // Reload all charts with filtered data
        await Promise.all([
            loadStrategicOptions(),
            loadValueCreationWaterfall(),
            loadRiskReturnMatrix(),
            loadGeographicDiversification(),
            loadPortfolioOptimization(),
            loadLegacyDealFunnel(),
            loadLegacyCountryMap(),
            loadLegacyTopDeals(),
            loadLegacyCapexBudget()
        ]);
        
        // Update filter status
        updateFilterStatus();
        
        // Update project count
        const projectCount = filteredData.deals ? filteredData.deals.length : '-';
        const countElement = document.getElementById('filtered-projects-count');
        if (countElement) {
            countElement.textContent = projectCount;
        }
        
        // Update URL with current filters
        updateURLWithFilters();
        
        console.log('✅ Executive filters applied successfully');
        
    } catch (error) {
        console.error('❌ Error applying filters:', error);
        updateFilterStatus('Error applying filters', false);
    }
}

function resetExecutiveFilters() {
    console.log('🔄 Resetting executive filters...');
    
    // Reset filter values
    currentFilters = {
        technology: 'all',
        country: 'all',
        status: 'all',
        scale: 'all',
        rtb_range: 'all',
        priority: 'all'
    };
    
    // Reset UI
    Object.keys(currentFilters).forEach(filterKey => {
        const element = document.getElementById(`filter-${filterKey.replace('_', '-')}`);
        if (element) {
            element.value = 'all';
        }
    });
    
    // Clear URL parameters
    updateURLWithFilters();
    
    // Reload original data
    initializeMcKinseyExecutiveView();
}

function updateURLWithFilters() {
    const url = new URL(window.location);
    
    // Clear existing filter parameters
    ['technology', 'country', 'status', 'scale', 'rtb_range', 'priority'].forEach(param => {
        url.searchParams.delete(param);
    });
    
    // Add active filters to URL
    Object.entries(currentFilters).forEach(([key, value]) => {
        if (value && value !== 'all') {
            url.searchParams.set(key, value);
        }
    });
    
    // Update URL without reloading page
    window.history.pushState({}, '', url);
}

function loadFiltersFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    let hasFilters = false;
    
    // Load filters from URL parameters
    Object.keys(currentFilters).forEach(filterKey => {
        const urlValue = urlParams.get(filterKey);
        if (urlValue) {
            currentFilters[filterKey] = urlValue;
            hasFilters = true;
            
            // Update UI element
            const element = document.getElementById(`filter-${filterKey.replace('_', '-')}`);
            if (element) {
                element.value = urlValue;
            }
        }
    });
    
    // Auto-apply filters if found in URL
    if (hasFilters) {
        console.log('🔗 Filters loaded from URL:', currentFilters);
        setTimeout(() => {
            applyExecutiveFilters();
        }, 1000); // Give time for filter options to load
    }
}

function updateFilterStatus(customMessage = null, isLoading = false) {
    const statusElement = document.getElementById('filter-status-text');
    if (!statusElement) return;
    
    if (customMessage) {
        statusElement.innerHTML = isLoading ? 
            `<i class="fas fa-spinner fa-spin mr-1"></i>${customMessage}` : 
            customMessage;
        return;
    }
    
    const activeFilters = Object.entries(currentFilters)
        .filter(([key, value]) => value !== 'all')
        .map(([key, value]) => `${key}: ${value}`);
    
    if (activeFilters.length === 0) {
        statusElement.textContent = 'No filters applied';
    } else {
        statusElement.textContent = `Active filters: ${activeFilters.join(', ')}`;
    }
}

// Filter functions are loaded automatically when McKinsey view initializes

// ==============================================================================
// GLOBAL EXPOSURE
// ==============================================================================

window.initializeMcKinseyExecutiveView = initializeMcKinseyExecutiveView;
window.generateExecutiveInsights = generateExecutiveInsights;
window.loadExecutiveFilters = loadExecutiveFilters;
window.applyExecutiveFilters = applyExecutiveFilters;
window.resetExecutiveFilters = resetExecutiveFilters;
window.updateURLWithFilters = updateURLWithFilters;
window.loadFiltersFromURL = loadFiltersFromURL;
window.autoApplyFilters = autoApplyFilters;

console.log('✅ McKinsey Executive Module loaded successfully');