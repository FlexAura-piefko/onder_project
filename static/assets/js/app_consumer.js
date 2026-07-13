
let currentConsumerId = 'П-10_Л-1-0.4кВ_ТП-1458';

let allConsumers = [];

async function fetchAPI(endpoint) {
    try {
        const response = await fetch(`https://FlexAura.pythonanywhere.com/api${endpoint}`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error(`Ошибка запроса к ${endpoint}:`, error);
        return null;
    }
}

function safeNumber(value) {
    const num = parseFloat(value);
    return isNaN(num) ? 0 : num;
}

function updateElement(id, value) {
    const el = document.getElementById(id);
    if (el) {
        el.textContent = value;
        return true;
    }
    console.warn(`Элемент #${id} не найден`);
    return false;
}


async function loadConsumerList() {
    console.log('🔄 Загрузка списка потребителей...');
    try {
        const clients = await fetchAPI('/clients');
        if (clients && clients.length) {
            allConsumers = clients;
            populateConsumerSelect();
            console.log(`Загружено ${allConsumers.length} потребителей`);
        }
    } catch (error) {
        console.error('Ошибка загрузки списка:', error);
    }
}

function populateConsumerSelect() {
    const select = document.getElementById('objectSelect');
    if (!select) return;
    
    select.innerHTML = '';
    
    allConsumers.forEach(c => {
        const option = document.createElement('option');
        option.value = c.id;
        option.textContent = `${c.name || c.id} · ${c.address || ''}`;
        if (c.id === currentConsumerId) {
            option.selected = true;
        }
        select.appendChild(option);
    });
    
}


async function loadConsumerData(consumerId) {
    if (!consumerId) {
        consumerId = currentConsumerId;
    }
    
    
    try {
        const [client, hourly] = await Promise.all([
            fetchAPI(`/clients/${consumerId}`),
            fetchAPI(`/consumer-hourly/${consumerId}`)
        ]);
        
        if (!client || !client.id) {
            console.warn('Клиент не найден');
            updateElement('consumerGreeting', 'Клиент не найден');
            return;
        }
        
        currentConsumerId = client.id;
        const select = document.getElementById('objectSelect');
        if (select) {
            select.value = client.id;
        }
        
        updateElement('consumerGreeting', `Здравствуйте, ${client.name || 'Клиент'}`);
        updateElement('consumerObjectMeta', `${client.address || '—'} · фидер ${client.line_code || '—'}`);
        
        const avgPower = safeNumber(client.avg_power_kw);
        const peakPower = safeNumber(client.peak_power_kw);
        const rate = 4.78;
        const monthlyKwh = avgPower * 24 * 30;
        const monthlyCost = monthlyKwh * rate;
        
        updateElement('mDue', `${Math.round(monthlyCost).toLocaleString('ru-RU')} ₽`);
        updateElement('mForecast', `${Math.round(monthlyCost * 1.1).toLocaleString('ru-RU')} ₽`);
        updateElement('mEnergy', `${Math.round(monthlyKwh).toLocaleString('ru-RU')} кВтч`);
        
        const statusEl = document.getElementById('mStatus');
        if (statusEl) {
            const statusText = peakPower > 10 ? 'Есть отклонения' : 'Стабильно';
            statusEl.textContent = statusText;
            statusEl.className = `value ${peakPower > 10 ? 'warn' : 'good'}`;
            const noteEl = statusEl.nextElementSibling;
            if (noteEl) {
                noteEl.textContent = peakPower > 10 ? `${peakPower.toFixed(1)} кВт · пиковая нагрузка` : 'В пределах нормы';
            }
        }
        
        const meterNumber = client.meter_number || '—';
        updateElement('overviewMeterStatus', 'На связи');
        document.getElementById('overviewMeterStatus').className = 'good';
        updateElement('overviewMeterReading', '—');
        updateElement('overviewMeterCheck', '—');
        
        const budget = 3000;
        const percent = Math.min(100, Math.round(monthlyCost / budget * 100));
        updateElement('budgetPercent', `${percent}%`);
        const fill = document.getElementById('budgetFill');
        if (fill) {
            fill.style.width = `${percent}%`;
        }
        
        const quickPay = document.getElementById('quickPay');
        if (quickPay) {
            quickPay.textContent = `Оплатить ${Math.round(monthlyCost).toLocaleString('ru-RU')} ₽`;
        }
        const paymentAmount = document.getElementById('paymentAmount');
        if (paymentAmount) {
            paymentAmount.value = Math.round(monthlyCost);
        }
        
        updateConsumerChart(hourly);
        
        
    } catch (error) {
        console.error('Ошибка загрузки данных:', error);
        updateElement('consumerGreeting', 'Ошибка загрузки данных');
        updateElement('mDue', '—');
        updateElement('mForecast', '—');
        updateElement('mEnergy', '—');
    }
}


function updateConsumerChart(hourly) {
    if (!hourly || !hourly.length) {
        console.warn('Нет почасовых данных для графика');
        return;
    }
    
    const data = Array.from({length: 24}, (_, i) => {
        const found = hourly.find(h => h.hour == i);
        return found ? safeNumber(found.avg_power_kw) : 0;
    });
    
    const maxVal = Math.max(...data, 0.1);
    const w = 455, h = 185, left = 25, top = 20;
    
    const points = data.map((v, i) => {
        const x = left + i * (w / (data.length - 1));
        const y = top + (maxVal - v) / maxVal * h;
        return (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
    }).join(' ');
    
    const path = document.getElementById('detailUsagePath');
    if (path) {
        path.setAttribute('d', points);
    }
    
    // Обновляем метки времени
    const labels = document.getElementById('detailLabels');
    if (labels) {
        const hours = ['00', '04', '08', '12', '16', '20'];
        labels.innerHTML = hours.map((h, i) => {
            const x = left + i * (w / (hours.length - 1));
            return `<text x="${x}" y="225" text-anchor="middle" class="chart-label">${h}</text>`;
        }).join('');
    }
    
    // Обновляем числовые метки
    const valueLabels = document.getElementById('detailValueLabels');
    if (valueLabels) {
        const step = Math.max(1, Math.floor(data.length / 6));
        const positions = [];
        for (let i = 0; i < data.length; i += step) {
            positions.push(i);
        }
        if (positions[positions.length - 1] !== data.length - 1) {
            positions.push(data.length - 1);
        }
        valueLabels.innerHTML = positions.map(i => {
            const x = left + i * (w / (data.length - 1));
            const y = top + (maxVal - data[i]) / maxVal * h - 14;
            return `<text x="${x}" y="${y}" text-anchor="middle" font-size="8" fill="var(--accent)" font-weight="500">${data[i].toFixed(1)}</text>`;
        }).join('');
    }
}


function setupConsumerSwitching() {
    const select = document.getElementById('objectSelect');
    if (!select) return;
    
    select.addEventListener('change', function(e) {
        const newId = this.value;
        if (newId && newId !== currentConsumerId) {
            loadConsumerData(newId);
        }
    });
}


async function init() {
    await loadConsumerList();
    setupConsumerSwitching();
    await loadConsumerData(currentConsumerId);
}

document.addEventListener('DOMContentLoaded', init);