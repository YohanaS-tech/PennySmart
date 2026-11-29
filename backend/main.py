from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from .database import connect, init_db
from .financial_engine import financial_position, evaluate_purchase, income_recommendation

app = FastAPI(title="PennySmart API", version="3.0")
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"]
)
init_db()

class StartingBudget(BaseModel):
    amount: float = Field(ge=0)

class IncomeIn(BaseModel):
    source: str = Field(min_length=1, max_length=80)
    amount: float = Field(gt=0)

class PlanIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    estimated_price: float = Field(gt=0)
    priority: str

class PurchaseIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price: float = Field(gt=0)
    planned_id: int | None = None
    confirm: bool = False

class SavingsIn(BaseModel):
    amount: float = Field(gt=0)
    note: str = "Savings"

def rows(db, query):
    return [dict(r) for r in db.execute(query).fetchall()]

def get_data(db):
    settings = dict(db.execute("SELECT * FROM settings WHERE id=1").fetchone())
    income = rows(db, "SELECT * FROM income ORDER BY id DESC")
    planned = rows(db, "SELECT * FROM planned WHERE status='planned' ORDER BY id")
    all_planned = rows(db, "SELECT * FROM planned ORDER BY id DESC")
    purchases = rows(db, "SELECT * FROM purchases ORDER BY id DESC")
    savings = rows(db, "SELECT * FROM savings ORDER BY id DESC")
    position = financial_position(settings["starting_budget"], income, purchases, savings, planned)
    return {
        "starting_budget": settings["starting_budget"],
        "income": income, "planned": all_planned,
        "purchases": purchases, "savings_entries": savings,
        "position": position
    }

@app.get("/api/state")
def state():
    with connect() as db:
        return get_data(db)

@app.post("/api/starting-budget")
def set_starting_budget(data: StartingBudget):
    with connect() as db:
        db.execute("UPDATE settings SET starting_budget=? WHERE id=1", (data.amount,))
        return get_data(db)

@app.post("/api/income")
def add_income(data: IncomeIn):
    with connect() as db:
        db.execute("INSERT INTO income(source, amount) VALUES (?,?)", (data.source.strip(), data.amount))
        result = get_data(db)
        recommendation = income_recommendation(data.amount, result["planned"])
        result["recommendation"] = recommendation
        return result

@app.post("/api/planned")
def add_planned(data: PlanIn):
    if data.priority not in {"must-have", "important", "optional"}:
        raise HTTPException(400, "Choose must-have, important, or optional.")
    with connect() as db:
        db.execute("INSERT INTO planned(name, estimated_price, priority) VALUES (?,?,?)",
                   (data.name.strip(), data.estimated_price, data.priority))
        return get_data(db)

@app.delete("/api/planned/{item_id}")
def delete_planned(item_id: int):
    with connect() as db:
        db.execute("DELETE FROM planned WHERE id=? AND status='planned'", (item_id,))
        return get_data(db)

@app.post("/api/purchases")
def add_purchase(data: PurchaseIn):
    with connect() as db:
        current = get_data(db)
        linked = None
        priority = "optional"
        if data.planned_id is not None:
            linked = db.execute("SELECT * FROM planned WHERE id=? AND status='planned'",
                                (data.planned_id,)).fetchone()
            if not linked:
                raise HTTPException(404, "That planned item is no longer outstanding.")
            priority = linked["priority"]
        decision = evaluate_purchase(data.price, priority, current["position"], data.confirm)
        if decision["status"] == "blocked":
            return {"decision": decision, "state": current}
        if decision["requires_confirmation"]:
            return {"decision": decision, "state": current}
        db.execute("INSERT INTO purchases(name, price, planned_id) VALUES (?,?,?)",
                   (data.name.strip(), data.price, data.planned_id))
        if linked:
            db.execute("UPDATE planned SET status='purchased' WHERE id=?", (data.planned_id,))
        return {"decision": decision, "state": get_data(db)}

@app.delete("/api/purchases/{purchase_id}")
def delete_purchase(purchase_id: int):
    with connect() as db:
        purchase = db.execute("SELECT * FROM purchases WHERE id=?", (purchase_id,)).fetchone()
        if purchase:
            if purchase["planned_id"]:
                db.execute("UPDATE planned SET status='planned' WHERE id=?", (purchase["planned_id"],))
            db.execute("DELETE FROM purchases WHERE id=?", (purchase_id,))
        return get_data(db)

@app.post("/api/savings")
def add_savings(data: SavingsIn):
    with connect() as db:
        current = get_data(db)
        if data.amount > current["position"]["cash_balance"]:
            raise HTTPException(400, "You cannot save more than your current cash balance.")
        db.execute("INSERT INTO savings(amount, note) VALUES (?,?)", (data.amount, data.note.strip() or "Savings"))
        return get_data(db)

@app.delete("/api/savings/{saving_id}")
def remove_savings(saving_id: int):
    with connect() as db:
        db.execute("DELETE FROM savings WHERE id=?", (saving_id,))
        return get_data(db)

@app.post("/api/reset")
def reset():
    with connect() as db:
        for table in ("income", "planned", "purchases", "savings"):
            db.execute(f"DELETE FROM {table}")
        db.execute("UPDATE settings SET starting_budget=0 WHERE id=1")
        return get_data(db)
