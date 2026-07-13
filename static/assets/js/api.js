
const API_BASE = 'https://FlexAura.pythonanywhere.com/api';

async function fetchAPI(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...(options.headers || {})
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error(`ошибка запроса к ${endpoint}:`, error);
        return null;
    }
}

async function fetchSummary() {
    return fetchAPI('/summary');
}

async function fetchClients() {
    return fetchAPI('/clients');
}

async function fetchDebtors(limit = 10) {
    return fetchAPI(`/debtors?limit=${limit}`);
}

async function fetchClient(clientId) {
    return fetchAPI(`/clients/${clientId}`);
}

async function fetchClientPayments(clientId) {
    return fetchAPI(`/clients/${clientId}/payments`);
}

async function fetchHealth() {
    return fetchAPI('/health');
}