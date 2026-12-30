"""Template output, used when there is no API key or the model reply is invalid."""


def _findings(context):
    return [f"{a.get('rule')} rule triggered (severity {a.get('severity')})" for a in context.get("alerts", [])] or ["No alerts recorded"]


def _activity(context):
    totals = context.get("totals", {})
    return (
        f"{totals.get('count', 0)} transactions reviewed, INR {totals.get('inflow', 0):,.0f} received "
        f"and INR {totals.get('outflow', 0):,.0f} sent."
    )


def summary(context):
    level = context.get("customer", {}).get("riskLevel", "unrated")
    return {
        "overview": f"Case {context.get('caseRef')} concerns Customer-1, rated {level} risk. {_activity(context)}",
        "findings": _findings(context),
        "next_steps": ["Confirm the source of funds", "Compare activity with declared income"],
    }


def report(context):
    return {
        "subject": f"Case {context.get('caseRef')}: activity of Customer-1",
        "grounds_for_suspicion": _findings(context),
        "transaction_overview": _activity(context),
        "recommendation": "Officer review required. Source of funds is not yet established.",
    }
