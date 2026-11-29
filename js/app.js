const STORAGE_KEY = "pennysmart-state";

const elements = {
    budgetForm: document.getElementById("budget-form"),
    budgetInput: document.getElementById("monthly-budget-input"),
    budgetMessage: document.getElementById("budget-message"),
    balance: document.getElementById("available-balance"),
    totalSpent: document.getElementById("total-spent"),
    totalSpentInline: document.getElementById("total-spent-inline"),
    plannedTotal: document.getElementById("planned-total"),
    plannedCount: document.getElementById("planned-count"),
    progressBar: document.getElementById("progress-bar"),
    progressLabel: document.getElementById("progress-label"),

    incomeForm: document.getElementById("income-form"),
    incomeSource: document.getElementById("income-source"),
    incomeAmount: document.getElementById("income-amount"),
    incomeList: document.getElementById("income-list"),

    planForm: document.getElementById("plan-form"),
    planName: document.getElementById("plan-item-name"),
    planEstimate: document.getElementById("estimated-price"),
    planPriority: document.getElementById("purchase-priority"),
    plannedList: document.getElementById("planned-purchase-list"),

    expenseForm: document.getElementById("expense-form"),
    planSelect: document.getElementById("purchase-plan-select"),
    expenseName: document.getElementById("expense-name"),
    expensePrice: document.getElementById("expense-price"),
    purchaseWarning: document.getElementById("purchase-warning"),
    purchaseList: document.getElementById("purchase-list"),

    savingsForm: document.getElementById("savings-form"),
    savingsAmount: document.getElementById("savings-amount"),
    savingsBalance: document.getElementById("savings-balance"),
    savingsMessage: document.getElementById("savings-message"),
    withdrawSavings: document.getElementById("withdraw-savings-button"),
    resetButton: document.getElementById("reset-button")
};

function createEmptyState() {
    return {
        monthlyBudget: 0,
        additionalIncome: [],
        purchases: [],
        plannedPurchases: [],
        savings: 0
    };
}

function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return createEmptyState();

        const parsed = JSON.parse(saved);
        return {
            ...createEmptyState(),
            ...parsed,
            additionalIncome: Array.isArray(parsed.additionalIncome) ? parsed.additionalIncome : [],
            purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
            plannedPurchases: Array.isArray(parsed.plannedPurchases) ? parsed.plannedPurchases : [],
            savings: Number.isFinite(Number(parsed.savings)) ? Number(parsed.savings) : 0
        };
    } catch (error) {
        console.error("Could not load PennySmart data:", error);
        return createEmptyState();
    }
}

let state = loadState();

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function money(amount) {
    return "$" + Number(amount || 0).toFixed(2);
}

function getTotalIncome() {
    return state.additionalIncome.reduce(function(total, item) {
        return total + item.amount;
    }, 0);
}

function getTotalSpent() {
    return state.purchases.reduce(function(total, item) {
        return total + item.price;
    }, 0);
}

function getAvailableBalance() {
    return state.monthlyBudget + getTotalIncome() - getTotalSpent() - state.savings;
}

function getOutstandingPlans() {
    return state.plannedPurchases.filter(function(item) {
        return item.status === "planned";
    });
}

function getOutstandingPlanTotal() {
    return getOutstandingPlans().reduce(function(total, item) {
        return total + item.estimatedPrice;
    }, 0);
}

function showMessage(element, message, type) {
    element.textContent = message || "";
    element.classList.remove("message-success", "message-warning", "message-error");
    if (type) element.classList.add("message-" + type);
}

function updateDashboard() {
    const available = getAvailableBalance();
    const spent = getTotalSpent();
    const outstanding = getOutstandingPlans();
    const plannedTotal = getOutstandingPlanTotal();
    const totalBudgetResources = state.monthlyBudget + getTotalIncome();
    const percentage = totalBudgetResources > 0
        ? Math.min((spent / totalBudgetResources) * 100, 100)
        : 0;

    elements.balance.textContent = money(available);
    elements.totalSpent.textContent = money(spent);
    elements.totalSpentInline.textContent = money(spent) + " spent";
    elements.plannedTotal.textContent = money(plannedTotal);
    elements.plannedCount.textContent =
        outstanding.length + (outstanding.length === 1 ? " outstanding item" : " outstanding items");
    elements.savingsBalance.textContent = money(state.savings);

    elements.progressBar.style.width = percentage + "%";
    elements.progressBar.setAttribute("aria-valuenow", String(Math.round(percentage)));
    elements.progressLabel.textContent = totalBudgetResources > 0
        ? Math.round(percentage) + "% used"
        : "Set a budget to see your progress.";

    elements.budgetInput.value = state.monthlyBudget || "";
}

function renderIncome() {
    elements.incomeList.innerHTML = "";

    if (state.additionalIncome.length === 0) {
        elements.incomeList.innerHTML = '<p class="empty-state">No additional income recorded yet.</p>';
        return;
    }

    state.additionalIncome.forEach(function(income) {
        const row = document.createElement("div");
        row.className = "record-item";

        const details = document.createElement("div");
        details.className = "record-details";

        const title = document.createElement("strong");
        title.textContent = income.source;

        const amount = document.createElement("span");
        amount.textContent = "+" + money(income.amount);
        amount.className = "income-amount";

        details.append(title);
        row.append(details, amount);
        elements.incomeList.appendChild(row);
    });
}

function renderPlannedPurchases() {
    const outstanding = getOutstandingPlans();
    elements.plannedList.innerHTML = "";

    if (outstanding.length === 0) {
        elements.plannedList.innerHTML = '<p class="empty-state">No planned purchases yet.</p>';
    }

    outstanding.forEach(function(plan) {
        const row = document.createElement("article");
        row.className = "record-item";

        const details = document.createElement("div");
        details.className = "record-details";

        const title = document.createElement("strong");
        title.textContent = plan.name;

        const meta = document.createElement("span");
        meta.textContent = "Estimated " + money(plan.estimatedPrice);

        const priority = document.createElement("span");
        priority.className = "priority-badge priority-" + plan.priority;
        priority.textContent = plan.priority.replace("-", " ");

        details.append(title, meta, priority);

        const actions = document.createElement("div");
        actions.className = "record-actions";

        const recordButton = document.createElement("button");
        recordButton.type = "button";
        recordButton.className = "small-button";
        recordButton.textContent = "Record";
        recordButton.addEventListener("click", function() {
            elements.planSelect.value = String(plan.id);
            elements.expenseName.value = plan.name;
            elements.expensePrice.value = plan.estimatedPrice;
            elements.expenseName.focus();
        });

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "small-button button-secondary";
        removeButton.textContent = "Remove";
        removeButton.addEventListener("click", function() {
            state.plannedPurchases = state.plannedPurchases.filter(function(item) {
                return item.id !== plan.id;
            });
            saveState();
            renderAll();
        });

        actions.append(recordButton, removeButton);
        row.append(details, actions);
        elements.plannedList.appendChild(row);
    });

    updatePlanSelect();
}

function updatePlanSelect() {
    const currentValue = elements.planSelect.value;
    elements.planSelect.innerHTML = '<option value="">Unplanned purchase</option>';

    getOutstandingPlans().forEach(function(plan) {
        const option = document.createElement("option");
        option.value = String(plan.id);
        option.textContent = plan.name + " - " + money(plan.estimatedPrice);
        elements.planSelect.appendChild(option);
    });

    if (getOutstandingPlans().some(function(plan) {
        return String(plan.id) === currentValue;
    })) {
        elements.planSelect.value = currentValue;
    }
}

function renderPurchases() {
    elements.purchaseList.innerHTML = "";

    if (state.purchases.length === 0) {
        elements.purchaseList.innerHTML = '<p class="empty-state">No purchases yet.</p>';
        return;
    }

    state.purchases.slice().reverse().forEach(function(purchase) {
        const row = document.createElement("article");
        row.className = "record-item";

        const details = document.createElement("div");
        details.className = "record-details";

        const title = document.createElement("strong");
        title.textContent = purchase.name;

        const actual = document.createElement("span");
        actual.textContent = "Actual price: " + money(purchase.price);

        details.append(title, actual);

        if (purchase.estimatedPrice !== null && purchase.estimatedPrice !== undefined) {
            const comparison = document.createElement("span");
            const difference = purchase.price - purchase.estimatedPrice;

            if (difference > 0) {
                comparison.textContent = money(difference) + " over estimate";
                comparison.className = "comparison-over";
            } else if (difference < 0) {
                comparison.textContent = money(Math.abs(difference)) + " under estimate";
                comparison.className = "comparison-under";
            } else {
                comparison.textContent = "Exactly as estimated";
                comparison.className = "comparison-equal";
            }

            details.appendChild(comparison);
        }

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "small-button button-danger";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", function() {
            const linkedPlan = state.plannedPurchases.find(function(plan) {
                return plan.id === purchase.plannedPurchaseId;
            });

            if (linkedPlan) linkedPlan.status = "planned";

            state.purchases = state.purchases.filter(function(item) {
                return item.id !== purchase.id;
            });

            saveState();
            renderAll();
        });

        row.append(details, deleteButton);
        elements.purchaseList.appendChild(row);
    });
}

function renderAll() {
    updateDashboard();
    renderIncome();
    renderPlannedPurchases();
    renderPurchases();
}

elements.budgetForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const amount = Number(elements.budgetInput.value);
    if (elements.budgetInput.value.trim() === "" || !Number.isFinite(amount) || amount < 0) {
        showMessage(elements.budgetMessage, "Enter a valid budget of zero or more.", "error");
        return;
    }

    state.monthlyBudget = amount;
    saveState();
    renderAll();

    showMessage(elements.budgetMessage, "Your starting budget has been saved.", "success");
});

elements.incomeForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const source = elements.incomeSource.value.trim();
    const amount = Number(elements.incomeAmount.value);

    if (!source || !Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid income source and amount.");
        return;
    }

    state.additionalIncome.push({
        id: Date.now(),
        source: source,
        amount: amount,
        date: new Date().toISOString()
    });

    elements.incomeForm.reset();
    saveState();
    renderAll();
});

elements.planForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = elements.planName.value.trim();
    const estimate = Number(elements.planEstimate.value);
    const priority = elements.planPriority.value;

    if (!name || !Number.isFinite(estimate) || estimate <= 0 || !priority) {
        alert("Enter a valid item name, estimated price and priority.");
        return;
    }

    state.plannedPurchases.push({
        id: Date.now(),
        name: name,
        estimatedPrice: estimate,
        priority: priority,
        status: "planned",
        date: new Date().toISOString()
    });

    elements.planForm.reset();
    saveState();
    renderAll();
});

elements.planSelect.addEventListener("change", function() {
    const selectedPlan = getOutstandingPlans().find(function(plan) {
        return String(plan.id) === elements.planSelect.value;
    });

    if (selectedPlan) {
        elements.expenseName.value = selectedPlan.name;
    }
});

elements.expenseForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const name = elements.expenseName.value.trim();
    const price = Number(elements.expensePrice.value);

    if (!name || !Number.isFinite(price) || price <= 0) {
        showMessage(elements.purchaseWarning, "Enter a valid item name and price.", "error");
        return;
    }

    const selectedPlan = getOutstandingPlans().find(function(plan) {
        return String(plan.id) === elements.planSelect.value;
    });

    const available = getAvailableBalance();
    const warnings = [];

    if (selectedPlan && price > selectedPlan.estimatedPrice) {
        warnings.push(
            "This costs " + money(price - selectedPlan.estimatedPrice) +
            " more than your estimate."
        );
    }

    if (price > available) {
        warnings.push(
            "This purchase is " + money(price - available) +
            " more than your available balance."
        );
    }

    if (selectedPlan && selectedPlan.priority !== "must-have") {
        const mustHaveTotal = getOutstandingPlans()
            .filter(function(plan) {
                return plan.priority === "must-have" && plan.id !== selectedPlan.id;
            })
            .reduce(function(total, plan) {
                return total + plan.estimatedPrice;
            }, 0);

        if (available - price < mustHaveTotal) {
            warnings.push(
                "After this purchase, you may not have enough money for your remaining must-have plans."
            );
        }
    }

    if (warnings.length > 0) {
        const proceed = window.confirm(
            warnings.join("\n\n") + "\n\nDo you still want to record this purchase?"
        );

        if (!proceed) return;
    }

    state.purchases.push({
        id: Date.now(),
        name: name,
        price: price,
        plannedPurchaseId: selectedPlan ? selectedPlan.id : null,
        estimatedPrice: selectedPlan ? selectedPlan.estimatedPrice : null,
        priceDifference: selectedPlan ? price - selectedPlan.estimatedPrice : null,
        date: new Date().toISOString()
    });

    if (selectedPlan) selectedPlan.status = "purchased";

    elements.expenseForm.reset();
    showMessage(elements.purchaseWarning, "", null);
    saveState();
    renderAll();
});

elements.savingsForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const amount = Number(elements.savingsAmount.value);
    const available = getAvailableBalance();

    if (!Number.isFinite(amount) || amount <= 0) {
        showMessage(elements.savingsMessage, "Enter a valid savings amount.", "error");
        return;
    }

    if (amount > available) {
        showMessage(elements.savingsMessage, "You cannot allocate more than your available balance.", "error");
        return;
    }

    state.savings += amount;
    elements.savingsForm.reset();
    saveState();
    renderAll();
    showMessage(elements.savingsMessage, money(amount) + " moved into savings.", "success");
});

elements.withdrawSavings.addEventListener("click", function() {
    if (state.savings <= 0) {
        showMessage(elements.savingsMessage, "You do not have savings allocated yet.", "warning");
        return;
    }

    const amount = state.savings;
    state.savings = 0;
    saveState();
    renderAll();
    showMessage(elements.savingsMessage, money(amount) + " moved back to your available balance.", "success");
});

elements.resetButton.addEventListener("click", function() {
    const confirmed = window.confirm(
        "This will permanently clear PennySmart data saved in this browser. Continue?"
    );

    if (!confirmed) return;

    state = createEmptyState();
    saveState();
    elements.budgetForm.reset();
    elements.incomeForm.reset();
    elements.planForm.reset();
    elements.expenseForm.reset();
    elements.savingsForm.reset();
    showMessage(elements.budgetMessage, "", null);
    showMessage(elements.purchaseWarning, "", null);
    showMessage(elements.savingsMessage, "", null);
    renderAll();
});

renderAll();
