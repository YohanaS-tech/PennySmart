const budgetForm = document.getElementById('budget-form');
const balanceDisplay = document.getElementById("available-balance");
const budgetInput = document.getElementById("monthly-budget-input");
const budgetMessage= document.getElementById("budget-message");
const expenseForm = document.getElementById("expense-form");
const expenseNameInput = document.getElementById("expense-name");
const expensePriceInput = document.getElementById("expense-price");
const purchaseList = document.getElementById("purchase-list");
const emptyPurchaseMessage = document.getElementById("empty-purchase-message");
const totalSpentDisplay = document.getElementById("total-spent");
const progressBar = document.querySelector(".progress-bar");
const progressLabel = document.querySelector(".progress-label");
const planForm = document.getElementById("plan-form");
const planItemName = document.getElementById("plan-item-name");
const estimatedPriceInput = document.getElementById("estimated-price");
const purchasePriority = document.getElementById("purchase-priority");
const plannedPurchaseList = document.getElementById("planned-purchase-list");
const emptyPlanMessage = document.getElementById("empty-plan-message");

let monthlyBudget = 0;
let availableBalance = 0;
let totalSpent = 0;

let purchases = []; 
let plannedPurchases = [];

function updateBudgetStatus() {
    balanceDisplay.textContent = "$" + availableBalance.toFixed(2);
    totalSpentDisplay.textContent = "Total spent: $" + totalSpent.toFixed(2);

    if (progressBar && progressLabel) {
        const progress = monthlyBudget > 0
            ? Math.min((totalSpent / monthlyBudget) * 100, 100)
            : 0;

        progressBar.style.width = progress + "%";
        progressBar.setAttribute("aria-valuenow", String(Math.round(progress)));
        progressLabel.textContent = monthlyBudget > 0
            ? progress.toFixed(0) + "% of your monthly budget used"
            : "Set a monthly budget to track progress.";
    }
}

budgetForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const newBudget = Number(budgetInput.value);

    if (budgetInput.value.trim() === "" || !Number.isFinite(newBudget) || newBudget < 0) {
        alert("Please enter a valid monthly budget of zero or more.");
        return;
    }

    monthlyBudget = newBudget;
    availableBalance = monthlyBudget - totalSpent;

    updateBudgetStatus();

    if (availableBalance < 0) {
        budgetMessage.textContent = "Warning: Your spending is higher than your new budget.";
    } else {
        budgetMessage.textContent = "Your budget has been saved successfully!";
    }

    console.log("Monthly Budget:", monthlyBudget);
});

budgetInput.addEventListener("input", function() {
    budgetMessage.textContent = "";
});

function displayPurchases() {
    purchaseList.innerHTML = "";

    purchases.forEach(function(purchase) {
        const purchaseItem = document.createElement("div");

        const itemDetails = document.createElement("span");
        itemDetails.textContent = purchase.name + " - $" + purchase.price.toFixed(2);

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.type = "button";

        deleteButton.addEventListener("click", function() {
            purchases = purchases.filter(function(item) {
                return item.id !== purchase.id;
            });

            availableBalance += purchase.price;
            totalSpent -= purchase.price;

            updateBudgetStatus();
            displayPurchases();

            if (purchases.length === 0) {
                purchaseList.appendChild(emptyPurchaseMessage);
            }

            if (monthlyBudget > 0) {
                budgetMessage.textContent = availableBalance < 0
                ? "Warning: Your spending is higher than your budget."
                : "Your budget is up to date.";
}
        });

        purchaseItem.appendChild(itemDetails);
        purchaseItem.appendChild(deleteButton);
        purchaseList.appendChild(purchaseItem);
    });
}
expenseForm.addEventListener("submit", function(event) {
    event.preventDefault(); //prevent the form from submitting and refreshing the page

    const itemName = expenseNameInput.value.trim();
    const itemPrice = Number(expensePriceInput.value);//convert the input value to a number
  

    
    if(itemName === "" || !Number.isFinite(itemPrice) || itemPrice <= 0)
 {
    alert("Please enter a valid item name and price.");
    return;
 } // first if checks that the item name and prices are valid.

    if(itemPrice > availableBalance) {
        alert("You don't have enough available money for this purchase.");
        return;
    } // checks whether the purchase costs more than the avialbale balance.

      purchases.push({
        id: Date.now(), // it turns the current time in milliseconds
        name: itemName,
        price: itemPrice
    });



    console.log("Item:", itemName);
    console.log("Price:", itemPrice);
    
availableBalance -= itemPrice;
totalSpent += itemPrice;

updateBudgetStatus();

if (emptyPurchaseMessage.isConnected) {
    emptyPurchaseMessage.remove();
}

displayPurchases();

expenseNameInput.value = "";
expensePriceInput.value = ""; 
});

planForm.addEventListener("submit", function(event){
    event.preventDefault();

    const itemName = planItemName.value.trim();
    const estimatedPrice = Number(estimatedPriceInput.value);
    const priority = purchasePriority.value;

    if(
        itemName === "" || 
        !Number.isFinite(estimatedPrice) ||
        estimatedPrice <= 0 ||
        priority === ""
    ) {
        alert("Please enter valid Purchase details.")
        return;
    }

    plannedPurchases.push({
        id: Date.now(),
        name:itemName,
        estimatedPrice: estimatedPrice,
        priority: priority,
        status: "planned"
    });

    if (emptyPlanMessage.isConnected) {
        emptyPlanMessage.remove(); 
    }

    displayPlannedPurchases();

    
    console.log("Planned Purchases:", plannedPurchases)

})

function displayPlannedPurchases(){
    plannedPurchaseList.innerHTML = "";

    plannedPurchases.forEach(function(purchase){
        const purchaseItem = document.createElement("div");
        const itemDetails = document.createElement("p");

       itemDetails.textContent = purchase.name + " - $" + purchase.estimatedPrice.toFixed(2);
       
       const priorityLabel = document.createElement("span");

       priorityLabel.textContent = purchase.priority;
       priorityLabel.classList.add("priority-" + purchase.priority);

       purchaseItem.appendChild(itemDetails);
       purchaseItem.appendChild(priorityLabel);
        
       purchaseItem.appendChild(itemDetails);

        plannedPurchaseList.appendChild(purchaseItem);

    })
    }
