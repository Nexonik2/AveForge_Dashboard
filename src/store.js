import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

export const dashboardStore = () => ({
    metrics: null,
    isLoading: true,
    error: null,
    chartInstance: null,
    
    searchQuery: '',
    isSearchOpen: false,

    activeView: 'home',
    selectedProfile: null,
    activeSidebarTab: 'players',

    goHome() {
        this.activeView = 'home';
        this.selectedProfile = null;
        this.$nextTick(() => { this.renderChart(); });
    },

    selectPlayer(player) {
        // Look up the complete player data from the master profiles array
        const fullProfile = this.metrics.profiles.players.find(p => p.user_name === player.user_name);
        
        // Use the full profile if found, otherwise fallback to the lite version
        this.selectedProfile = fullProfile || player;
        
        this.activeView = 'profile';
        this.searchQuery = '';
        this.isSearchOpen = false;
    },

    goToDataStudio() {
        this.activeView = 'data-studio';
        this.selectedProfile = null;
    },

    formatValue(value, format) {
        if (value === null || value === undefined) return '-';
        
        switch(format) {
            case 'int':
                return Number(value).toLocaleString();
            case 'float2':
                return Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            case 'pct':
            case 'percent':
                return `${Number(value)}%`;
            case 'eth':
                return `${Number(value)} ETH`;
            default:
                return value;
        }
    },

    getPlayerNameById(id) {
        if (!this.metrics?.profiles?.players) return `Player #${id}`;
        const player = this.metrics.profiles.players.find(p => p.id === id);
        return player ? player.user_name : `Player #${id}`;
    },

    get searchResults() {
        if (!this.metrics || !this.metrics.profiles || !this.searchQuery) return [];
        const query = this.searchQuery.toLowerCase();
        return this.metrics.profiles.players
            .filter(p => (p.user_name || '').toLowerCase().includes(query))
            .sort((a, b) => a.rank_all - b.rank_all)
            .slice(0, 8);
    },

    activeKpiCategory: 'overview',
    activeChart: 'activity',
    timeframe: 14,

    setKpiCategory(category) {
        this.activeKpiCategory = category;
    },

    setChart(chartName) {
        this.activeChart = chartName;
        this.renderChart();
    },

    setTimeframe(days) {
        this.timeframe = days;
        this.renderChart();
    },

    renderChart() {
        if (!this.metrics) return;
        const canvas = document.getElementById('mainChart');
        if (!canvas) return; 
        
        const ctx = canvas.getContext('2d');
        
        // Robust data path resolution
        let chartData;
        if (this.activeChart === 'lootboxes') {
            chartData = this.metrics.charts?.gameplay?.lootboxes_per_day || 
                        this.metrics.gameplay?.lootboxes_per_day;
        } else {
            chartData = this.metrics.charts?.[this.activeChart];
        }
        
        // If data is missing, destroy the old chart so it doesn't look frozen
        if (!chartData) {
            console.warn(`Data missing for chart: ${this.activeChart}. Check your JSON paths!`);
            if (this.chartInstance) {
                this.chartInstance.destroy();
                this.chartInstance = null;
            }
            return;
        }

        if (this.chartInstance) {
            this.chartInstance.destroy();
        }

        const textColor = '#a1a1aa'; 
        const gridColor = '#27272a'; 
        const lineHighlight = '#60a5fa'; 
        const days = this.timeframe; 
        
        const labels = chartData.dates.slice(-days);
        let datasets = [];
        let scalesConfig = {
            x: { ticks: { color: textColor }, grid: { color: gridColor } },
            y: { beginAtZero: true, ticks: { color: textColor }, grid: { color: gridColor } }
        };

        if (this.activeChart === 'activity') {
            datasets = [
                { label: 'Active Players', type: 'bar', data: chartData.daily_active_players.slice(-days), backgroundColor: '#71717a', borderRadius: 4, order: 1 },
                { label: 'New Players', type: 'bar', data: chartData.daily_new_players.slice(-days), backgroundColor: '#a1a1aa', borderRadius: 4, order: 1 },
                { label: 'Avg Level', type: 'line', data: chartData.daily_avg_level.slice(-days), borderColor: lineHighlight, backgroundColor: lineHighlight, borderWidth: 2, tension: 0.3, yAxisID: 'y1', order: 0, pointBackgroundColor: '#09090b', pointBorderWidth: 2 }
            ];
            scalesConfig.y1 = { type: 'linear', position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { color: lineHighlight, callback: (val) => 'Lvl ' + val } };
        } 
        else if (this.activeChart === 'orders') {
            datasets = [
                { label: 'Licenses', data: chartData.daily_by_type.license.slice(-days), backgroundColor: '#a1a1aa', stack: 'Stack 0', order: 1 },
                { label: 'Lootboxes', data: chartData.daily_by_type.lootbox.slice(-days), backgroundColor: '#71717a', stack: 'Stack 0', order: 1 },
                { label: 'Energy', data: chartData.daily_by_type.energy.slice(-days), backgroundColor: '#52525b', stack: 'Stack 0', order: 1 },
                { label: 'Revenue (ETH)', type: 'line', data: chartData.daily_revenue_eth.slice(-days), borderColor: lineHighlight, backgroundColor: lineHighlight, borderWidth: 2, tension: 0.3, yAxisID: 'y1', order: 0, pointBackgroundColor: '#09090b', pointBorderWidth: 2 }
            ];
            scalesConfig.y1 = { type: 'linear', position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { color: lineHighlight, callback: (val) => val + ' ETH' } };
        }
        else if (this.activeChart === 'marketplace') {
            datasets = [
                { label: 'Market Transactions', data: chartData.daily_transactions.slice(-days), backgroundColor: '#71717a', borderRadius: 4, order: 1 },
                { label: 'Volume (ETH)', type: 'line', data: chartData.daily_volume_eth.slice(-days), borderColor: lineHighlight, backgroundColor: lineHighlight, borderWidth: 2, tension: 0.3, yAxisID: 'y1', order: 0, pointBackgroundColor: '#09090b', pointBorderWidth: 2 }
            ];
            scalesConfig.y1 = { type: 'linear', position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { color: lineHighlight, callback: (val) => val + ' ETH' } };
        }
        else if (this.activeChart === 'lootboxes') {
            datasets = [
                { label: 'Lootboxes Opened', type: 'bar', data: chartData.daily_opened.slice(-days), backgroundColor: '#71717a', borderRadius: 4, order: 1 },
                { label: 'Volume (ETH)', type: 'line', data: chartData.daily_volume_eth.slice(-days), borderColor: lineHighlight, backgroundColor: lineHighlight, borderWidth: 2, tension: 0.3, yAxisID: 'y1', order: 0, pointBackgroundColor: '#09090b', pointBorderWidth: 2 }
            ];
            scalesConfig.y1 = { type: 'linear', position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { color: lineHighlight, callback: (val) => val + ' ETH' } };
        }

        this.chartInstance = new Chart(ctx, {
            type: 'bar',
            data: { labels: labels, datasets: datasets },
            options: {
                responsive: true, maintainAspectRatio: false, 
                interaction: { mode: 'index', intersect: false },
                plugins: { 
                    legend: { labels: { color: textColor, usePointStyle: true, boxWidth: 8 } }, 
                    tooltip: { backgroundColor: '#18181b', titleColor: '#e4e4e7', bodyColor: '#a1a1aa', borderColor: '#3f3f46', borderWidth: 1 } 
                },
                scales: scalesConfig
            }
        });
    },

    renderAnalytics() {
        if (!this.metrics) return;
        
        const textColor = '#a1a1aa';
        const gridColor = '#27272a';
        const brandBlue = '#60a5fa'; 

        // Auto-resolve paths: Check root level first, fallback to nested inside .charts
        const mechData = this.metrics.players?.mech_totals || this.metrics.charts?.players?.mech_totals;
        const battleData = this.metrics.gameplay?.battle_outcomes || this.metrics.charts?.gameplay?.battle_outcomes;
        const levelData = this.metrics.players?.level_distribution || this.metrics.charts?.players?.level_distribution;

        // 1. Mech Distribution (Doughnut)
        const mechCtx = document.getElementById('mechChart')?.getContext('2d');
        if (mechCtx && mechData) {
            if (this.mechChartInstance) this.mechChartInstance.destroy();
            this.mechChartInstance = new Chart(mechCtx, {
                type: 'doughnut',
                data: {
                    labels: mechData.labels,
                    datasets: [{
                        data: mechData.values,
                        backgroundColor: [brandBlue, '#a1a1aa', '#71717a', '#3f3f46'], 
                        borderWidth: 0, hoverOffset: 4
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false, cutout: '70%',
                        plugins: { 
                            legend: { position: 'right', labels: { color: textColor, usePointStyle: true, boxWidth: 8 } }, 
                            tooltip: { 
                            backgroundColor: '#18181b', 
                            titleColor: '#e4e4e7', 
                            bodyColor: '#a1a1aa',
                            callbacks: {
                                label: function(context) {
                                    const value = context.raw;
                                    const total = context.chart._metasets[context.datasetIndex].total;
                                    const percentage = ((value / total) * 100).toFixed(1) + '%';
                                    return `${context.label}: ${value} (${percentage})`;
                                }
                            }
                        }
                    }
                }
            });
        } else {
            console.warn("Skipping Mech Chart: Missing Canvas ID or 'mech_totals' data.");
        }

        // 2. Battle Outcomes (Doughnut)
        const battleCtx = document.getElementById('battleChart')?.getContext('2d');
        if (battleCtx && battleData) {
            if (this.battleChartInstance) this.battleChartInstance.destroy();
            this.battleChartInstance = new Chart(battleCtx, {
                type: 'doughnut',
                data: {
                    labels: battleData.labels,
                    datasets: [{
                        data: battleData.values,
                        backgroundColor: [brandBlue, '#52525b', '#27272a'],
                        borderWidth: 0, hoverOffset: 4
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false, cutout: '70%',
                        plugins: { 
                            legend: { position: 'right', labels: { color: textColor, usePointStyle: true, boxWidth: 8 } }, 
                            tooltip: { 
                            backgroundColor: '#18181b', 
                            titleColor: '#e4e4e7', 
                            bodyColor: '#a1a1aa',
                            callbacks: {
                                label: function(context) {
                                    const value = context.raw;
                                    const total = context.chart._metasets[context.datasetIndex].total;
                                    const percentage = ((value / total) * 100).toFixed(1) + '%';
                                    return `${context.label}: ${value} (${percentage})`;
                                }
                            }
                        }
                    }
                }
            });
        } else {
            console.warn("Skipping Battle Chart: Missing Canvas ID or 'battle_outcomes' data.");
        }

        // 3. Level Distribution (Histogram / Vertical Bar)
        const levelCtx = document.getElementById('levelChart')?.getContext('2d');
        if (levelCtx && levelData) {
            if (this.levelChartInstance) this.levelChartInstance.destroy();
            this.levelChartInstance = new Chart(levelCtx, {
                type: 'bar',
                data: {
                    labels: levelData.labels,
                    datasets: [{
                        label: 'Players',
                        data: levelData.values,
                        backgroundColor: '#71717a', 
                        hoverBackgroundColor: brandBlue, 
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { 
                        legend: { display: false }, 
                        tooltip: { backgroundColor: '#18181b', titleColor: '#e4e4e7', bodyColor: '#a1a1aa' } 
                    },
                    scales: {
                        x: { ticks: { color: textColor }, grid: { display: false } },
                        y: { beginAtZero: true, ticks: { color: textColor }, grid: { color: gridColor } }
                    }
                }
            });
        } else {
            console.warn("Skipping Level Chart: Missing Canvas ID or 'level_distribution' data.");
        }
    },

    async init() {
        try {
            await new Promise(r => setTimeout(r, 600)); 
            const response = await fetch('/data/metrics.json'); // Note the leading slash for Vite public folder
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            
            this.metrics = await response.json();

            if (this.metrics.top_tables) {
                const keys = Object.keys(this.metrics.top_tables);
                if (keys.length > 0 && !keys.includes(this.activeKpiCategory)) {
                    this.activeKpiCategory = keys[0];
                }
            }

            this.isLoading = false;
            
            this.$nextTick(() => { 
                this.renderChart(); 
                
                // 50ms delay ensures Alpine has fully expanded the collapse wrapper heights
                setTimeout(() => {
                    this.renderAnalytics(); 
                }, 50);
            });
        } catch (err) {
            this.error = "Unable to fetch metrics.json data.";
            this.isLoading = false;
            console.error(err);
        }
    }
});