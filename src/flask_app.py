from flask import Flask, jsonify
from flask_cors import CORS
import mysql.connector
import os

app = Flask(__name__)
CORS(app)

DB_CONFIG = {
    'host': 'FlexAura.mysql.pythonanywhere-services.com',
    'user': 'FlexAura',
    'password': 'New_password',
    'database': 'FlexAura$CaseData'
}

def get_db():
    conn = mysql.connector.connect(**DB_CONFIG)
    return conn

@app.route('/api/health')
def health():
    return jsonify({"status": "ok", "message": "API is running on Flask!"})

@app.route('/api/summary')
def summary():
    conn = get_db()
    cur = conn.cursor(dictionary=True)

    cur.execute("SELECT COUNT(*) as total FROM consumers")
    total_consumers = cur.fetchone()['total']

    cur.execute("SELECT SUM(cost_rub - paid_rub) as total_debt FROM payments")
    result = cur.fetchone()
    total_debt = result['total_debt'] if result and result['total_debt'] else 0

    cur.execute("SELECT SUM(volume_kwh) as total_kwh FROM payments")
    result = cur.fetchone()
    total_kwh = result['total_kwh'] if result and result['total_kwh'] else 0

    conn.close()

    return jsonify({
        "total_consumers": total_consumers,
        "total_debt": float(total_debt),
        "total_consumption_kwh": float(total_kwh)
    })

@app.route('/api/debtors')
def debtors():
    conn = get_db()
    cur = conn.cursor(dictionary=True)

    cur.execute("""
        SELECT
            c.consumer_name,
            c.address,
            ROUND(SUM(p.cost_rub - p.paid_rub), 2) as total_debt
        FROM consumers c
        JOIN payments p ON c.consumer_code = p.consumer_code
        GROUP BY c.id, c.consumer_name, c.address
        HAVING SUM(p.cost_rub - p.paid_rub) > 0
        ORDER BY total_debt DESC
        LIMIT 10
    """)

    rows = cur.fetchall()
    conn.close()

    return jsonify(rows)

@app.route('/api/clients/<client_id>')
def client_detail(client_id):
    conn = get_db()
    cur = conn.cursor(dictionary=True)

    cur.execute("""
        SELECT
            consumer_code as id,
            consumer_name as name,
            consumer_type as type,
            personal_account as account,
            address,
            avg_power_kw,
            peak_power_kw,
            line_code,
            meter_number
        FROM consumers
        WHERE consumer_code = %s
    """, (client_id,))

    row = cur.fetchone()
    conn.close()

    if not row:
        return jsonify({"error": "Клиент не найден"}), 404

    return jsonify(row)

@app.route('/api/line-hourly')
def line_hourly():
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT * FROM line_hourly_agg ORDER BY line_code, hour")
    rows = cur.fetchall()
    conn.close()
    return jsonify(rows)

@app.route('/api/line-daily')
def line_daily():
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    cur.execute("SELECT * FROM line_daily_agg ORDER BY line_code, day")
    rows = cur.fetchall()
    conn.close()
    return jsonify(rows)

@app.route('/api/consumer-hourly/<consumer_code>')
def consumer_hourly(consumer_code):
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    cur.execute("""
        SELECT * FROM consumer_hourly_agg
        WHERE consumer_code = %s
        ORDER BY hour
    """, (consumer_code,))
    rows = cur.fetchall()
    conn.close()
    return jsonify(rows)

@app.route('/api/consumer-daily/<consumer_code>')
def consumer_daily(consumer_code):
    """Посуточные данные конкретного потребителя."""
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    cur.execute("""
        SELECT * FROM consumer_daily_agg
        WHERE consumer_code = %s
        ORDER BY day
    """, (consumer_code,))
    rows = cur.fetchall()
    conn.close()
    return jsonify(rows)

@app.route('/api/consumer-summary/<consumer_code>')
def consumer_summary(consumer_code):
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    cur.execute("""
        SELECT * FROM consumer_summary_agg
        WHERE consumer_code = %s
    """, (consumer_code,))
    row = cur.fetchone()
    conn.close()
    if not row:
        return jsonify({"error": "Потребитель не найден"}), 404
    return jsonify(row)

@app.route('/api/clients')
def clients():
    conn = get_db()
    cur = conn.cursor(dictionary=True)

    cur.execute("""
        SELECT
            consumer_code as id,
            consumer_name as name,
            consumer_type as type,
            personal_account as account,
            address,
            avg_power_kw,
            peak_power_kw,
            line_code
        FROM consumers
        ORDER BY consumer_name
    """)

    rows = cur.fetchall()
    conn.close()

    return jsonify(rows)

application = app

if __name__ == '__main__':
    app.run(debug=True)