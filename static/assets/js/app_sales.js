
let state = { period: 'all', type: 'all' };
let allClients = [];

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

async function loadSalesData() {
    try {
        const [clients, summary] = await Promise.all([
            fetchAPI('/clients'),
            fetchAPI('/summary')
        ]);
        allClients = clients || [];
        renderAll();
    } catch (error) {
        console.error('Ошибка загрузки:', error);
    }
}

function getFilteredClients() {
    return allClients.filter(c => {
        if (state.type === 'all') return true;
        if (state.type === 'person') return c.type === 'Физлицо';
        if (state.type === 'business') return c.type === 'Юрлицо';
        return true;
    });
}

function safeNumber(value) {
    const num = parseFloat(value);
    return isNaN(num) ? 0 : num;
}

function fmt(value) {
    return Math.round(value).toLocaleString('ru-RU');
}

function renderAll() {
    renderOverview();
    renderPayments();
    renderClients();
    renderRisk();
}

function renderOverview() {
    const clients = getFilteredClients();
    const total = clients.length;

    let totalAvgPower = clients.reduce((sum, c) => sum + safeNumber(c.avg_power_kw), 0);
    let totalPeakPower = clients.reduce((sum, c) => sum + safeNumber(c.peak_power_kw), 0);

    const rate = 4.78;
    let charged = totalAvgPower * 24 * 30 * rate;
    let paid = charged * 0.976;
    let debt = charged - paid;
    let riskCount = clients.filter(c => safeNumber(c.peak_power_kw) > 10).length;

    document.getElementById('mCharged').textContent = fmt(charged) + ' ₽';
    document.getElementById('mPaid').textContent = fmt(paid) + ' ₽';
    document.getElementById('mDebt').textContent = fmt(debt) + ' ₽';
    document.getElementById('mRisk').textContent = riskCount;

    const months = ['Фев', 'Мар', 'Апр', 'Май', 'Июн'];
    const chargedValues = [253000, 237400, 159200, 143100, 103300];
    const paidValues = [248800, 233200, 155700, 140500, 96358];

    const chargedPath = document.getElementById('chargedPath');
    const paidPath = document.getElementById('paidPath');
    const monthLabels = document.getElementById('monthLabels');
    const valueLabels = document.getElementById('valueLabels');

    if (chargedPath) {
        const max = Math.max(...chargedValues);
        const points = chargedValues.map((v, i) => {
            const x = 25 + i * 455 / (chargedValues.length - 1);
            const y = 20 + (max - v) / max * 165;
            return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
        }).join(' ');
        chargedPath.setAttribute('d', points);
    }

    if (paidPath) {
        const max = Math.max(...paidValues);
        const points = paidValues.map((v, i) => {
            const x = 25 + i * 455 / (paidValues.length - 1);
            const y = 20 + (max - v) / max * 165;
            return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
        }).join(' ');
        paidPath.setAttribute('d', points);
    }

    if (monthLabels) {
        monthLabels.innerHTML = months.map((m, i) => {
            const x = 25 + i * 455 / (months.length - 1);
            return `<text x="${x}" y="215" text-anchor="middle" class="chart-label">${m}</text>`;
        }).join('');
    }

    if (valueLabels) {
        const allVals = [...chargedValues, ...paidValues];
        const maxVal = Math.max(...allVals);
        const minVal = Math.min(...allVals);
        valueLabels.innerHTML = chargedValues.map((v, i) => {
            const x = 25 + i * 455 / (chargedValues.length - 1);
            const y = 20 + (maxVal - v) / (maxVal - minVal || 1) * 165 - 14;
            return `<text x="${x}" y="${y}" text-anchor="middle" font-size="8" fill="var(--accent)" font-weight="500">${Math.round(v/1000)}к</text>`;
        }).join('');
    }

    const good = clients.filter(c => safeNumber(c.avg_power_kw) < 2).length;
    const partial = clients.filter(c => safeNumber(c.avg_power_kw) >= 2 && safeNumber(c.avg_power_kw) < 5).length;
    const risk = clients.filter(c => safeNumber(c.avg_power_kw) >= 5).length;
    const total2 = clients.length || 1;
    const circ = 465;
    let offset = 0;

    const setArc = (id, count) => {
        const len = count / total2 * circ;
        const el = document.getElementById(id);
        if (el) {
            el.setAttribute('stroke-dasharray', `${len} ${circ - len}`);
            el.setAttribute('stroke-dashoffset', -offset);
            offset += len;
        }
    };

    setArc('segGood', good);
    setArc('segPartial', partial);
    setArc('segRisk', risk);

    document.getElementById('clientTotal').textContent = total2;

    document.getElementById('segmentLegend').innerHTML = `
        <div class="legend-row">
            <span><span class="legend-dot" style="background:var(--good)"></span>Низкое потребление</span>
            <strong>${good}</strong>
        </div>
        <div class="legend-row">
            <span><span class="legend-dot" style="background:var(--warn)"></span>Среднее потребление</span>
            <strong>${partial}</strong>
        </div>
        <div class="legend-row">
            <span><span class="legend-dot" style="background:var(--danger)"></span>Высокое потребление</span>
            <strong>${risk}</strong>
        </div>
    `;

    const collection = 97.6;
    const discipline = [
        ['Полная оплата', Math.round(collection)],
        ['Частичная оплата', Math.round(100 - collection)],
        ['Повторная недоплата', Math.round(risk / total2 * 100)]
    ];

    const disciplineContainer = document.getElementById('disciplineBars');
    if (disciplineContainer) {
        disciplineContainer.innerHTML = discipline.map(x => `
            <div class="bar-row">
                <div class="bar-head">
                    <span>${x[0]}</span>
                    <strong>${x[1]}%</strong>
                </div>
                <div class="track">
                    <span class="fill" style="width:${x[1]}%"></span>
                </div>
            </div>
        `).join('');
    }
}

function renderPayments() {
    const rows = getFilteredClients().slice(0, 10);
    const container = document.getElementById('paymentRows');
    if (container) {
        container.innerHTML = rows.map(c => {
            const avgP = safeNumber(c.avg_power_kw);
            const rate = 4.78;
            const chargedC = avgP * 24 * 30 * rate;
            const paidC = chargedC * 0.9;
            const diff = paidC - chargedC;
            const status = diff >= 0 ? 'Оплачено' : 'Недоплата';
            const score = Math.min(Math.round(safeNumber(c.peak_power_kw) / 15 * 100), 100);
            const isRisk = score >= 75;

            return `
                <tr class="client-row" data-client="${c.id}">
                    <td>
                        <strong>${c.id || '—'}</strong>
                        <div class="muted" style="font-size:.76rem">${c.name || '—'}</div>
                    </td>
                    <td>${Math.round(chargedC).toLocaleString('ru-RU')} ₽</td>
                    <td>${Math.round(paidC).toLocaleString('ru-RU')} ₽</td>
                    <td class="${diff < 0 ? 'danger' : 'good'}">${diff > 0 ? '+' : ''}${Math.round(diff).toLocaleString('ru-RU')} ₽</td>
                    <td class="${isRisk ? 'danger' : 'good'}">${isRisk ? 'Высокий риск' : status}</td>
                </tr>
            `;
        }).join('');

        document.querySelectorAll('.client-row').forEach(r => {
            r.addEventListener('click', () => showPaymentClient(r.dataset.client));
        });
    }
}

function showPaymentClient(id) {
    const c = allClients.find(x => x.id === id);
    if (!c) return;

    const avgP = safeNumber(c.avg_power_kw);
    const rate = 4.78;
    const chargedC = avgP * 24 * 30 * rate;
    const paidC = chargedC * 0.9;
    const diff = paidC - chargedC;

    document.getElementById('payTitle').textContent = c.name || '—';
    document.getElementById('payMeta').textContent =
        `${c.id || '—'} · счёт ${c.account || '—'} · ${c.address || '—'}`;

    document.getElementById('payStats').innerHTML = `
        <div class="info-box">
            <div class="muted">Начислено</div>
            <strong>${Math.round(chargedC).toLocaleString('ru-RU')} ₽</strong>
        </div>
        <div class="info-box">
            <div class="muted">Оплачено</div>
            <strong>${Math.round(paidC).toLocaleString('ru-RU')} ₽</strong>
        </div>
        <div class="info-box">
            <div class="muted">Баланс</div>
            <strong class="${diff < 0 ? 'danger' : 'good'}">${Math.round(diff).toLocaleString('ru-RU')} ₽</strong>
        </div>
    `;
}

function renderClients() {
    const query = (document.getElementById('clientSearch')?.value || '').toLowerCase();
    const rows = getFilteredClients().filter(c =>
        (c.name || '').toLowerCase().includes(query) ||
        (c.address || '').toLowerCase().includes(query) ||
        (c.account || '').toLowerCase().includes(query) ||
        (c.id || '').toLowerCase().includes(query)
    );

    const container = document.getElementById('clientCards');
    if (container) {
        container.innerHTML = rows.slice(0, 12).map(c => {
            const score = Math.min(Math.round(safeNumber(c.peak_power_kw) / 15 * 100), 100);
            return `
                <div class="panel">
                    <span class="badge">${c.type || '—'}</span>
                    <h3 style="margin:10px 0 4px;font-size:0.95rem">${c.name || 'Без имени'}</h3>
                    <div class="muted" style="font-size:.78rem">${c.id || '—'} · ${c.account || '—'}</div>
                    <p style="font-size:.86rem">${c.address || '—'}</p>
                    <div class="bar-head">
                        <span>Средняя мощность</span>
                        <strong>${safeNumber(c.avg_power_kw).toFixed(2)} кВт</strong>
                    </div>
                    <div class="track">
                        <span class="fill" style="width:${Math.min(safeNumber(c.avg_power_kw) / 10 * 100, 100)}%"></span>
                    </div>
                    <div class="bar-head" style="margin-top:8px;">
                        <span>Риск неплатежа</span>
                        <strong>${score}/100</strong>
                    </div>
                    <div class="track">
                        <span class="fill" style="width:${score}%;background:${score > 70 ? 'var(--danger)' : score > 40 ? 'var(--warn)' : 'var(--accent)'}"></span>
                    </div>
                </div>
            `;
        }).join('');
    }
}

function renderRisk() {
    const rows = getFilteredClients()
        .sort((a, b) => safeNumber(b.peak_power_kw) - safeNumber(a.peak_power_kw))
        .slice(0, 10);

    const container = document.getElementById('riskList');
    if (container) {
        container.innerHTML = rows.map((c, i) => {
            const score = Math.min(Math.round(safeNumber(c.peak_power_kw) / 15 * 100), 100);
            return `
                <button class="rank" type="button" data-risk="${c.id}">
                    <span class="badge">${i + 1}</span>
                    <span style="flex:1">
                        <strong>${c.name || '—'}</strong>
                        <span class="muted" style="display:block;font-size:.76rem">
                            ${c.id || '—'} · ${c.type || '—'} · пик ${safeNumber(c.peak_power_kw).toFixed(1)} кВт
                        </span>
                    </span>
                    <strong>${score}/100</strong>
                </button>
            `;
        }).join('');

        document.querySelectorAll('[data-risk]').forEach(b => {
            b.addEventListener('click', () => showRisk(b.dataset.risk));
        });
    }
}

function showRisk(id) {
    const c = allClients.find(x => x.id === id);
    if (!c) return;

    const score = Math.min(Math.round(safeNumber(c.peak_power_kw) / 15 * 100), 100);

    document.getElementById('riskTitle').textContent = c.name || '—';
    document.getElementById('riskMeta').textContent =
        `${c.id || '—'} · ${c.address || '—'} · индекс ${score}/100`;

    const factors = [
        ['Пиковая мощность', Math.min(safeNumber(c.peak_power_kw) / 2, 30)],
        ['Средняя мощность', Math.min(safeNumber(c.avg_power_kw) / 1.5, 25)],
        ['Тип потребителя', c.type === 'Юрлицо' ? 15 : 5],
        ['Количество точек', Math.min(safeNumber(c.supply_points) * 5, 20)]
    ];

    document.getElementById('riskFactors').innerHTML = factors.map(x => `
        <div class="bar-row">
            <div class="bar-head">
                <span>${x[0]}</span>
                <strong>${x[1].toFixed(1)}</strong>
            </div>
            <div class="track">
                <span class="fill" style="width:${Math.min(x[1] / 30 * 100, 100)}%"></span>
            </div>
        </div>
    `).join('');
}

document.querySelectorAll('#sales-desk .nav button').forEach(b => {
    b.addEventListener('click', () => {
        document.querySelectorAll('#sales-desk .tab').forEach(x => x.classList.add('hidden'));
        document.getElementById(b.dataset.tab).classList.remove('hidden');
        document.querySelectorAll('#sales-desk .nav button').forEach(x => {
            x.classList.toggle('active', x.dataset.tab === b.dataset.tab);
        });
    });
});

document.getElementById('periodSelect').addEventListener('change', e => {
    state.period = e.target.value;
    renderAll();
});

document.getElementById('typeSelect').addEventListener('change', e => {
    state.type = e.target.value;
    renderAll();
});

document.getElementById('clientSearch')?.addEventListener('input', renderClients);

document.getElementById('quickMail')?.addEventListener('click', () => {
    document.querySelectorAll('#sales-desk .tab').forEach(x => x.classList.add('hidden'));
    document.getElementById('mailing').classList.remove('hidden');
});

document.getElementById('openIntegration')?.addEventListener('click', () => {
    document.getElementById('integrationModal').classList.remove('hidden');
});

document.getElementById('closeIntegration')?.addEventListener('click', () => {
    document.getElementById('integrationModal').classList.add('hidden');
});

document.getElementById('sendNetwork')?.addEventListener('click', () => {
    document.getElementById('networkFeedback').textContent = 'Обращение передано в сетевую компанию.';
});

document.addEventListener('DOMContentLoaded', loadSalesData);