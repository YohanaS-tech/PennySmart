const API = "http://127.0.0.1:8000/api";
let appState = null;
let pendingPurchase = null;
const $ = (id) => document.getElementById(id);
const money = (value) => "$" + Number(value || 0).toFixed(2);
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(API + path, {
      headers: {"Content-Type":"application/json"},
      ...options
    });
  } catch (error) {
    throw new Error(`Cannot reach the PennySmart API at ${API}. Start the backend with "python -m uvicorn backend.main:app --reload". ${error.message}`);
  }

  const body = await response.text();
  let data = {};
  if (body) {
    try {
      data = JSON.parse(body);
    } catch {
      if (response.ok) throw new Error(`The PennySmart API returned invalid JSON (HTTP ${response.status}).`);
      throw new Error(`The PennySmart API request failed (HTTP ${response.status}): ${body}`);
    }
  }
  if (!response.ok) {
    const detail = data.detail;
    const message = Array.isArray(detail)
      ? detail.map(issue => `${Array.isArray(issue.loc) ? issue.loc.slice(1).join(".") + ": " : ""}${issue.msg || "Invalid input."}`).join(" ")
      : typeof detail === "string" ? detail : "Something went wrong.";
    throw new Error(message);
  }
  return data;
}
function showStatus(message) { $("status").textContent = message; }
function showNotice(id, html, success = false) {
  const el = $(id); el.innerHTML = html; el.classList.remove("hidden");
  el.classList.toggle("success", success);
}
function hideNotice(id) { $(id).classList.add("hidden"); }

function render(state) {
  appState = state;
  const p = state.position;
  $("budgetAmount").value = state.starting_budget || "";
  $("totalIncome").textContent = money(p.total_income);
  $("totalSpent").textContent = money(p.total_spent);
  $("cashBalance").textContent = money(p.cash_balance);
  $("totalSaved").textContent = money(p.savings);
  $("freeToSpend").textContent = money(p.free_to_spend);
  $("mustHave").textContent = money(p.must_have_commitments);
  $("important").textContent = money(p.important_commitments);
  $("optional").textContent = money(p.optional_commitments);
  $("totalPlanned").textContent = money(p.total_commitments);

  const outstanding = state.planned.filter(x => x.status === "planned");
  $("plannedList").innerHTML = outstanding.length ? outstanding.map(item => `
    <div class="list-item"><div class="item-main"><strong>${escapeHtml(item.name)}</strong><small>${item.priority.replace("-"," ")} · estimate ${money(item.estimated_price)}</small></div>
    <div class="item-actions"><button class="delete" data-delete-plan="${item.id}">Remove</button></div></div>`).join("") : '<p class="empty">No planned purchases yet.</p>';

  $("purchasePlan").innerHTML = '<option value="">No, an unplanned purchase</option>' + outstanding.map(item =>
    `<option value="${item.id}">${escapeHtml(item.name)} (${money(item.estimated_price)})</option>`).join("");

  $("purchaseList").innerHTML = state.purchases.length ? state.purchases.map(item => `
    <div class="list-item"><div class="item-main"><strong>${escapeHtml(item.name)}</strong><small>${new Date(item.created_at + "Z").toLocaleDateString()}</small></div>
    <div class="item-actions"><strong>${money(item.price)}</strong><button class="delete" data-delete-purchase="${item.id}">Undo</button></div></div>`).join("") : '<p class="empty">No purchases recorded yet.</p>';

  $("savingsList").innerHTML = state.savings_entries.length ? state.savings_entries.map(item => `
    <div class="list-item"><div class="item-main"><strong>${money(item.amount)}</strong><small>${escapeHtml(item.note)}</small></div><button class="delete" data-delete-saving="${item.id}">Move back</button></div>`).join("") : '<p class="empty">No savings set aside yet.</p>';
}

async function refresh() { render(await request("/state")); }

$("budgetForm").addEventListener("submit", async e => {
  e.preventDefault();
  try { render(await request("/starting-budget",{method:"POST",body:JSON.stringify({amount:Number($("budgetAmount").value)})})); showStatus("Starting budget saved."); }
  catch(err){showStatus(err.message);}
});
$("incomeForm").addEventListener("submit", async e => {
  e.preventDefault();
  try {
    const result = await request("/income",{method:"POST",body:JSON.stringify({source:$("incomeSource").value,amount:Number($("incomeAmount").value)})});
    render(result); $("incomeForm").reset();
    const r = result.recommendation;
    showNotice("incomeRecommendation", `<strong>Smart suggestion</strong>${escapeHtml(r.message)}${r.outstanding_must_haves.length ? `<br><small>Outstanding: ${r.outstanding_must_haves.map(escapeHtml).join(", ")}</small>` : ""}`, true);
  } catch(err){showStatus(err.message);}
});
$("planForm").addEventListener("submit", async e => {
  e.preventDefault();
  try {
    render(await request("/planned",{method:"POST",body:JSON.stringify({name:$("planName").value,estimated_price:Number($("planPrice").value),priority:$("planPriority").value})}));
    $("planForm").reset(); showStatus("Added to your plan.");
  } catch(err){showStatus(err.message);}
});
$("purchaseForm").addEventListener("submit", async e => {
  e.preventDefault();
  pendingPurchase = {name:$("purchaseName").value,price:Number($("purchasePrice").value),planned_id:$("purchasePlan").value ? Number($("purchasePlan").value) : null};
  await submitPurchase(false);
});
async function submitPurchase(confirm) {
  try {
    const result = await request("/purchases",{method:"POST",body:JSON.stringify({...pendingPurchase,confirm})});
    const d = result.decision;
    if (d.requires_confirmation) {
      showNotice("purchaseDecision", `<strong>⚠️ ${escapeHtml(d.message)}</strong><ul>${d.reasons.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ul><button type="button" id="confirmPurchase">I understand, record purchase</button><button type="button" class="secondary" id="cancelPurchase">Cancel</button>`);
      $("confirmPurchase").addEventListener("click",()=>submitPurchase(true));
      $("cancelPurchase").addEventListener("click",()=>{pendingPurchase=null;hideNotice("purchaseDecision");});
      return;
    }
    if (d.status === "blocked") {
      showNotice("purchaseDecision", `<strong>Purchase not recorded</strong>${escapeHtml(d.message)}<ul>${d.reasons.map(x=>`<li>${escapeHtml(x)}</li>`).join("")}</ul>`);
      return;
    }
    render(result.state); $("purchaseForm").reset(); pendingPurchase=null;
    showNotice("purchaseDecision", `<strong>${escapeHtml(d.message)}</strong>${d.reasons.map(escapeHtml).join("<br>")}`, d.status === "safe");
  } catch(err){showStatus(err.message);}
}
$("savingsForm").addEventListener("submit", async e => {
  e.preventDefault();
  try {
    render(await request("/savings",{method:"POST",body:JSON.stringify({amount:Number($("savingAmount").value),note:$("savingNote").value || "Savings"})}));
    $("savingsForm").reset(); showStatus("Amount moved to savings.");
  } catch(err){showStatus(err.message);}
});
document.addEventListener("click", async e => {
  const target = e.target instanceof Element ? e.target.closest("button") : null;
  if (!target) return;
  const plan = target.dataset.deletePlan, purchase = target.dataset.deletePurchase, saving = target.dataset.deleteSaving;
  try {
    if(plan) render(await request(`/planned/${plan}`,{method:"DELETE"}));
    if(purchase) render(await request(`/purchases/${purchase}`,{method:"DELETE"}));
    if(saving) render(await request(`/savings/${saving}`,{method:"DELETE"}));
  } catch(err){showStatus(err.message);}
});
$("resetButton").addEventListener("click", async () => {
  if(!confirm("This will permanently clear all PennySmart data on this device. Continue?")) return;
  try { render(await request("/reset",{method:"POST"})); hideNotice("incomeRecommendation");hideNotice("purchaseDecision");showStatus("Your data has been reset.");}
  catch(err){showStatus(err.message);}
});
refresh().catch(err => showStatus(err.message));
