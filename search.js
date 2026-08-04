// ===============================
// Supabase Configuration
// ===============================
const SUPABASE_URL = "https://fkpdcisqoxcufltcthvk.supabase.co";
const SUPABASE_KEY = "sb_publishable_hl6DLMlazVS91kfG9XPaOQ_SPGtmKaZ";
const TABLE_NAME = "employee";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const status = document.getElementById("status");
const resultsBody = document.getElementById("resultsBody");

document.getElementById("searchBtn").addEventListener("click", runSearch);
document.getElementById("clearBtn").addEventListener("click", clearSearch);

// Allow Enter key to trigger search from any input
document.querySelectorAll(".search-row input").forEach(el => {
    el.addEventListener("keydown", e => {
        if (e.key === "Enter") runSearch();
    });
});

async function runSearch() {

    const hrpn = document.getElementById("hrpnInput").value.trim();
    const mobile = document.getElementById("mobileInput").value.trim();
    const name = document.getElementById("nameInput").value.trim();

    resultsBody.innerHTML = "";
    status.style.color = "black";
    status.innerHTML = "Searching...";

    let query = supabaseClient.from(TABLE_NAME).select("*");

    if (hrpn) {
        query = query.ilike("hrpn", `%${hrpn}%`);
    }

    if (mobile) {
        query = query.ilike("mobile_no", `%${mobile}%`);
    }

    if (name) {
        query = query.or(
            `first_name.ilike.%${name}%,middle_name.ilike.%${name}%,last_name.ilike.%${name}%`
        );
    }

    query = query.order("sr_no", { ascending: true }).limit(200);

    const { data, error } = await query;

    if (error) {
        console.error(error);
        status.style.color = "red";
        status.innerHTML = `
            <div>
                <b>Search Error:</b> ${error.message}<br>
                Code: ${error.code || "N/A"}
            </div>`;
        return;
    }

    if (!data || data.length === 0) {
        status.style.color = "#b91c1c";
        status.innerHTML = "No matching records found.";
        return;
    }

    status.style.color = "#15803d";
    status.innerHTML = `Found ${data.length} record(s)${data.length === 200 ? " (showing first 200)" : ""}`;

    renderRows(data);
}

function renderRows(rows) {
    resultsBody.innerHTML = rows.map(r => `
        <tr>
            <td>${escapeHtml(r.sr_no)}</td>
            <td>${escapeHtml(r.hrpn)}</td>
            <td>${escapeHtml(r.first_name)}</td>
            <td>${escapeHtml(r.middle_name)}</td>
            <td>${escapeHtml(r.last_name)}</td>
            <td>${escapeHtml(r.dob)}</td>
            <td>${escapeHtml(r.pancard)}</td>
            <td>${escapeHtml(r.gpf_nps)}</td>
            <td>${escapeHtml(r.bank_account)}</td>
            <td>${escapeHtml(r.ifsc)}</td>
            <td>${escapeHtml(r.basic_pay)}</td>
            <td>${escapeHtml(r.mobile_no)}</td>
            <td>${escapeHtml(r.email)}</td>
        </tr>
    `).join("");
}

function clearSearch() {
    document.getElementById("hrpnInput").value = "";
    document.getElementById("mobileInput").value = "";
    document.getElementById("nameInput").value = "";
    resultsBody.innerHTML = "";
    status.innerHTML = "";
}

function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
}
