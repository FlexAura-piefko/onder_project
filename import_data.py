import csv
import mysql.connector

# Подключение к MySQL
conn = mysql.connector.connect(
    host="FlexAura.mysql.pythonanywhere-services.com",
    user="FlexAura",
    password="New_password",
    database="FlexAura$CaseData"
)

cursor = conn.cursor()


# Импорт consumers.csv
with open('/home/FlexAura/consumers.csv', 'r', encoding='utf-8') as f:
    reader = csv.DictReader(f, delimiter=';')
    count = 0
    for row in reader:
        try:
            cursor.execute("""
                INSERT INTO consumers
                (consumer_code, personal_account, meter_number, address, consumer_name,
                 consumer_type, phases, nominal_current, avg_power_kw, peak_power_kw, line_code)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """, (
                row.get('Потребитель', ''),
                row.get('Номер лицевого счета', ''),
                row.get('Номер прибора учета', ''),
                row.get('Адрес', ''),
                row.get('Наименование потребителя', ''),
                row.get('Тип/Принадлежность', ''),
                row.get('Применимые фазы', ''),
                row.get('Номинальный ток, А/Плавкая вставка', 0),
                row.get('Средняя мощность, кВт', 0),
                row.get('Пиковая мощность, кВт', 0),
                row.get('Код линии', '')
            ))
            count += 1
        except Exception as e:
            print(f"⚠️ Ошибка в строке {count}: {e}")
            continue

print(f"портировано {count} записей в consumers")

with open('/home/FlexAura/consumers-pay.csv', 'r', encoding='utf-8') as f:
    reader = csv.DictReader(f, delimiter=';')
    count = 0
    for row in reader:
        try:
            # Обработка даты (преобразуем "2026-02" в "2026-02-01")
            month_str = row.get('Месяц', '')
            if month_str and '-' in month_str:
                month_date = month_str + '-01'
            else:
                month_date = '2026-01-01'

            cursor.execute("""
                INSERT INTO payments
                (consumer_code, consumer_name, month_date, volume_kwh, cost_rub, paid_rub)
                VALUES (%s, %s, %s, %s, %s, %s)
            """, (
                row.get('Потребитель', ''),
                row.get('Наименование потребителя', ''),
                month_date,
                row.get('Объем потребления кВтч', 0),
                row.get('Стоимость услуг, руб', 0),
                row.get('Оплачено, руб', 0)
            ))
            count += 1
        except Exception as e:
            print(f"⚠️ Ошибка в строке {count}: {e}")
            continue

print(f"портировано {count} записей в payments")

# Сохраняем изменения
conn.commit()
cursor.close()
conn.close()
