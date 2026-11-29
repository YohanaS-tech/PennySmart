from decimal import Decimal

def money(value):
    return Decimal(str(value or 0)).quantize(Decimal("0.01"))

def total_income(starting_budget, additional_income):
    return money(starting_budget) + sum(
        (money(item["amount"]) for item in additional_income), money(0)
    )

def total_spent(purchases):
    return sum((money(item["price"]) for item in purchases), money(0))

def savings_total(savings):
    return sum((money(item["amount"]) for item in savings), money(0))

def outstanding_by_priority(planned):
    result = {"must-have": money(0), "important": money(0), "optional": money(0)}
    for item in planned:
        if item.get("status", "planned") == "planned":
            priority = item.get("priority", "optional")
            if priority in result:
                result[priority] += money(item["estimated_price"])
    return result

def financial_position(starting_budget, additional_income, purchases, savings, planned):
    income = total_income(starting_budget, additional_income)
    spent = total_spent(purchases)
    saved = savings_total(savings)
    cash_balance = income - spent - saved
    commitments = outstanding_by_priority(planned)
    committed = sum(commitments.values(), money(0))
    return {
        "total_income": float(income),
        "total_spent": float(spent),
        "savings": float(saved),
        "cash_balance": float(cash_balance),
        "must_have_commitments": float(commitments["must-have"]),
        "important_commitments": float(commitments["important"]),
        "optional_commitments": float(commitments["optional"]),
        "total_commitments": float(committed),
        "free_to_spend": float(cash_balance - committed),
    }

def evaluate_purchase(price, priority, position, confirm=False):
    price = money(price)
    cash = money(position["cash_balance"])
    free = money(position["free_to_spend"])
    must_have = money(position["must_have_commitments"])
    reasons = []

    if price > cash:
        return {"status": "blocked", "requires_confirmation": False,
                "message": "This purchase costs more than your current cash balance.",
                "reasons": ["Your cash balance is not enough to cover this purchase."]}

    remaining_cash = cash - price
    if priority == "optional" and remaining_cash < must_have:
        reasons.append("This optional purchase could use money needed for outstanding must-have items.")
    if price > free:
        reasons.append("This purchase would use money currently committed to planned purchases.")
    if remaining_cash < 0:
        reasons.append("This purchase would make your cash balance negative.")

    if reasons and not confirm:
        return {"status": "warning", "requires_confirmation": True,
                "message": "Check the impact before confirming this purchase.",
                "reasons": reasons}
    if reasons:
        return {"status": "confirmed_with_warning", "requires_confirmation": False,
                "message": "Purchase recorded after your confirmation.",
                "reasons": reasons}
    return {"status": "safe", "requires_confirmation": False,
            "message": "This purchase fits your current financial position.",
            "reasons": ["Your cash balance can cover it without using protected commitments."]}

def income_recommendation(amount, planned):
    amount = money(amount)
    must_haves = sorted(
        [p for p in planned if p.get("status", "planned") == "planned"
         and p.get("priority") == "must-have"],
        key=lambda p: p.get("id", 0)
    )
    total = sum((money(p["estimated_price"]) for p in must_haves), money(0))
    if must_haves:
        return {
            "message": "Consider directing this additional income toward your outstanding must-have items first.",
            "suggested_amount": float(min(amount, total)),
            "outstanding_must_haves": [p["name"] for p in must_haves]
        }
    return {
        "message": "You have no outstanding must-have items. Consider saving some of this income or funding an important item.",
        "suggested_amount": 0,
        "outstanding_must_haves": []
    }
