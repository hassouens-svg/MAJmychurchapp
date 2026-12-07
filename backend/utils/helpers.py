"""Shared helper functions used across routers."""


KPI_WEIGHTS = {
    "presence_dimanche": 5,
    "presence_fi": 2,
    "presence_reunion_disciples": 3,
    "service_eglise": 6,
    "consommation_pain_jour": 5,
    "bapteme": 2
}


def get_discipolat_level(score: float) -> str:
    if score < 20:
        return "Non classé"
    elif score < 40:
        return "Débutant"
    elif score < 60:
        return "Intermédiaire"
    else:
        return "Confirmé"


def calculate_kpi_score(kpi: dict) -> float:
    """Calcule le score KPI base sur les coefficients"""
    score = 0
    for key, weight in KPI_WEIGHTS.items():
        score += kpi.get(key, 0) * weight
    return score


def get_week_number(date_str):
    """Get ISO week number from date string"""
    from datetime import datetime
    try:
        date_obj = datetime.strptime(date_str, "%Y-%m-%d")
        return date_obj.isocalendar()[1]
    except Exception:
        return None


def get_weeks_in_month(year, month):
    """Get list of ISO week numbers in a given month"""
    from datetime import datetime
    import calendar
    weeks = set()
    num_days = calendar.monthrange(year, month)[1]
    for day in range(1, num_days + 1):
        d = datetime(year, month, day)
        weeks.add(d.isocalendar()[1])
    return sorted(weeks)
