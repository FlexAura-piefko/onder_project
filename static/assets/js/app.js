
const API_BASE = 'https://FlexAura.pythonanywhere.com/api';

let state = { tp: 'all', period: 'now' };
let hourlyData = [];
let clientsData = [];
async function fetchAPI(endpoint) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error(`Ошибка запроса к ${endpoint}:`, error);
        return null;
    }
}

async function loadDashboardData() {
    
    try {
        const [hourly, clients, summary] = await Promise.all([
            fetchAPI('/line-hourly'),
            fetchAPI('/clients'),
            fetchAPI('/summary')
        ]);
        
        hourlyData = hourly || [];
        clientsData = clients || [];
        
        
        updateUI();
        updateHourlyChart();
        
    }
}

function updateUI() {
    updateMetrics();
    updateTPBars();
    updateFeederLosses();
    updateRanking();
}

function updateMetrics() {
    if (hourlyData.length > 0) {
        const totalAvg = hourlyData.reduce((sum, d) => sum + parseFloat(d.avg_power_kw), 0);
        const avgLoad = totalAvg / hourlyData.length;
        document.getElementById('metricLoad').textContent = avgLoad.toFixed(1) + ' кВт';
    }
    const energy = hourlyData.length > 0 ? 
        hourlyData.reduce((sum, d) => sum + parseFloat(d.avg_power_kw), 0) * 24 / 1000 : 0;
    document.getElementById('metricEnergy').textContent = energy.toFixed(2) + ' МВт·ч';
    
    const loss = 2.4;
    document.getElementById('metricLoss').textContent = loss.toFixed(1) + '%';
    
    const riskCount = clientsData.filter(c => parseFloat(c.peak_power_kw) > 10).length;
    document.getElementById('metricRisk').textContent = riskCount;
}

function updateTPBars() {
    const container = document.getElementById('tpBars');
    if (!container) return;
    
    if (!clientsData.length) {
        container.innerHTML = '<p class="muted">Нет данных</p>';
        return;
    }
    
    const tpMap = {};
    clientsData.forEach(c => {
        const line = c.line_code || 'L?';
        const tp = line.charAt(0) === 'L' ? `ТП-${line.charAt(1)}` : 'ТП-?';
        if (!tpMap[tp]) tpMap[tp] = { count: 0, totalPower: 0 };
        tpMap[tp].count += 1;
        tpMap[tp].totalPower += parseFloat(c.avg_power_kw) || 0;
    });
    
    const entries = Object.entries(tpMap).map(([name, data]) => ({ 
        name, 
        count: data.count, 
        totalPower: data.totalPower 
    }));
    const maxPower = Math.max(...entries.map(e => e.totalPower), 1);
    
    container.innerHTML = entries.map(tp => {
        const percent = (tp.totalPower / maxPower * 100).toFixed(1);
        return `
            <div class="bar-row">
                <div class="bar-head">
                    <span>${tp.name}</span>
                    <strong>${tp.totalPower.toFixed(1)} кВт</strong>
                </div>
                <div class="track">
                    <span class="fill" style="width:${percent}%"></span>
                </div>
                <div class="muted" style="font-size:.75rem;margin-top:5px">
                    ${tp.count} потребителей
                </div>
            </div>
        `;
    }).join('');
}

function updateFeederLosses() {
    const container = document.getElementById('feederBars');
    if (!container) return;
    
    if (!clientsData.length) {
        container.innerHTML = '<p class="muted">Нет данных</p>';
        return;
    }
    const feederMap = {};
    clientsData.forEach(c => {
        const line = c.line_code || 'L?';
        if (!feederMap[line]) feederMap[line] = { count: 0, totalPower: 0, peakPower: 0 };
        feederMap[line].count += 1;
        feederMap[line].totalPower += parseFloat(c.avg_power_kw) || 0;
        feederMap[line].peakPower += parseFloat(c.peak_power_kw) || 0;
    });
    
    const entries = Object.entries(feederMap).map(([name, data]) => ({
        name,
        count: data.count,
        totalPower: data.totalPower,
        peakPower: data.peakPower,
        lossPercent: data.totalPower > 0 ? 
            ((data.peakPower - data.totalPower) / data.totalPower * 100) : 0
    }));
    
    entries.sort((a, b) => b.lossPercent - a.lossPercent);
    const top5 = entries.slice(0, 5);
    const maxLoss = Math.max(...top5.map(e => e.lossPercent), 1);
    
    container.innerHTML = top5.map(f => {
        const color = f.lossPercent > 10 ? 'var(--danger)' : 
                      f.lossPercent > 5 ? 'var(--warn)' : 'var(--accent)';
        const percent = (f.lossPercent / maxLoss * 100).toFixed(1);
        return `
            <div class="bar-row">
                <div class="bar-head">
                    <span>${f.name}</span>
                    <strong style="color:${color}">${f.lossPercent.toFixed(1)}%</strong>
                </div>
                <div class="track">
                    <span class="fill" style="width:${percent}%;background:${color}"></span>
                </div>
                <div class="muted" style="font-size:.75rem;margin-top:5px">
                    ${f.count} потр. · пик ${f.peakPower.toFixed(1)} кВт
                </div>
            </div>
        `;
    }).join('');
}

function updateRanking() {
    const container = document.getElementById('rankList');
    if (!container) return;
    
    if (!clientsData.length) {
        container.innerHTML = '<p class="muted">Нет данных</p>';
        return;
    }
    
    const sorted = [...clientsData]
        .sort((a, b) => parseFloat(b.peak_power_kw) - parseFloat(a.peak_power_kw))
        .slice(0, 10);
    
    container.innerHTML = sorted.map((c, i) => {
        const peak = parseFloat(c.peak_power_kw) || 0;
        const score = Math.min(Math.round(peak / 15 * 100), 100);
        return `
            <button class="rank" type="button">
                <span class="badge">${i+1}</span>
                <span style="flex:1">
                    <strong>${c.name || c.id}</strong>
                    <span class="muted" style="display:block;font-size:.78rem">${c.line_code || '—'} · ${c.type || '—'}</span>
                </span>
                <strong>${score}/100</strong>
            </button>
        `;
    }).join('');
}

function updateHourlyChart() {
    if (!hourlyData || !hourlyData.length) {
        document.getElementById('chartSubtitle').textContent = 'Нет данных';
        return;
    }
    
    const hours = Array.from({length: 24}, (_, i) => i);
    const avgByHour = hours.map(h => {
        const vals = hourlyData.filter(d => d.hour == h).map(d => parseFloat(d.avg_power_kw));
        return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    });
    
    const maxVal = Math.max(...avgByHour, 1);
    const minVal = Math.min(...avgByHour, 0);
    const range = maxVal - minVal || 1;
    
    const w = 400, h = 150, left = 20, top = 20;
    
    const points = avgByHour.map((v, i) => {
        const x = left + i * (w / (avgByHour.length - 1));
        const y = top + (maxVal - v) / range * h;
        return (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
    }).join(' ');
    
    document.getElementById('mainPath').setAttribute('d', points);
    document.getElementById('areaPath').setAttribute('d', points + ' L420 180 L20 180 Z');
    
    const smoothed = avgByHour.map((v, i) => {
        const window = 3;
        let sum = 0, count = 0;
        for (let j = Math.max(0, i - window); j < Math.min(avgByHour.length, i + window + 1); j++) {
            sum += avgByHour[j];
            count++;
        }
        return sum / count;
    });
    
    const basePoints = smoothed.map((v, i) => {
        const x = left + i * (w / (smoothed.length - 1));
        const y = top + (maxVal - v) / range * h;
        return (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
    }).join(' ');
    document.getElementById('basePath').setAttribute('d', basePoints);
    
    const labels = ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'];
    const positions = [0, 4, 8, 12, 16, 20, 23];
    const labelEls = document.querySelectorAll('#x1, #x2, #x3');
    if (labelEls.length === 3) {
        labelEls[0].textContent = '00:00';
        labelEls[1].textContent = '12:00';
        labelEls[2].textContent = '24:00';
    }
    
    document.getElementById('chartSubtitle').textContent = 
        `Почасовой профиль нагрузки (среднее по ${hourlyData.length / 24} линиям)`;
    
    const labelsGroup = document.getElementById('valueLabels');
    if (labelsGroup) {
        const step = Math.max(1, Math.floor(avgByHour.length / 6));
        const labelPositions = [];
        for (let i = 0; i < avgByHour.length; i += step) {
            labelPositions.push(i);
        }
        if (labelPositions[labelPositions.length - 1] !== avgByHour.length - 1) {
            labelPositions.push(avgByHour.length - 1);
        }
        
        labelsGroup.innerHTML = labelPositions.map(i => {
            const x = left + i * (w / (avgByHour.length - 1));
            const y = top + (maxVal - avgByHour[i]) / range * h - 12;
            return `<text x="${x}" y="${y}" text-anchor="middle" font-size="8" fill="var(--accent)" font-weight="500">${avgByHour[i].toFixed(1)}</text>`;
        }).join('');
    }
}

document.getElementById('tpSelect').addEventListener('change', function() {
    state.tp = this.value;
    loadDashboardData();
});

document.getElementById('periodSelect').addEventListener('change', function() {
    state.period = this.value;
    loadDashboardData();
});
document.addEventListener('DOMContentLoaded', loadDashboardData);