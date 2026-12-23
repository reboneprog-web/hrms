// ======================================================
// HRMS Employee Search  (Single Search + Multiple HRPN)
// એક જ ફાઇલ - search.js (search1.js હવે જરૂરી નથી)
// ======================================================

// ---------- Supabase Configuration ----------
const SUPABASE_URL = "https://vinqcvzikcfpxafqnmpp.supabase.co";
const SUPABASE_KEY = "sb_publishable_hoOjmOLjI-Sm79J3abnhjg_FTuHZOU7";

const EMPLOYEE_TABLE = "employee";
const POSTING_TABLE = "currentposting";

const SINGLE_LIMIT = 200;   // Single search માં વધુમાં વધુ રેકોર્ડ
const CHUNK_SIZE = 100;     // .in() ક્વેરીમાં એક સાથે મોકલવાના HRPN

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ---------- DOM ----------
const statusEl = document.getElementById("status");
const resultsBody = document.getElementById("resultsBody");

// Single search
const hrpnInput = document.getElementById("hrpnInput");
const mobileInput = document.getElementById("mobileInput");
const nameInput = document.getElementById("nameInput");
const searchBtn = document.getElementById("searchBtn");
const clearBtn = document.getElementById("clearBtn");

// Multiple HRPN search
const toggleMultiBtn = document.getElementById("toggleMultiBtn");
const multiSearchContainer = document.getElementById("multiSearchContainer");
const multiHrpnInput = document.getElementById("multiHrpnInput");
const multiSearchBtn = document.getElementById("multiSearchBtn");
const multiClearBtn = document.getElementById("multiClearBtn");

// ---------- Common helpers ----------
function setStatus(text, color = "black") {
    statusEl.style.color = color;
    statusEl.textContent = text;
}

function escapeHtml(value) {
    if (value === null || value === undefined) return "";

    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function chunkArray(arr, size) {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
        chunks.push(arr.slice(i, i + size));
    }
    return chunks;
}

// HRPN ની યાદી માટે currentposting ટેબલમાંથી posting મેળવે છે (બંને search માટે સમાન)
async function fetchPostingMap(hrpns) {
    const postingMap = new Map();
    if (!hrpns || hrpns.length === 0) return postingMap;

    for (const chunk of chunkArray(hrpns, CHUNK_SIZE)) {
        const { data: postings, error } = await supabaseClient
            .from(POSTING_TABLE)
            .select("*")
            .in("hrpn", chunk);

        if (error) throw error;

        // દરેક HRPN માટે પહેલું posting રાખો
        for (const p of postings || []) {
            const key = String(p.hrpn ?? "").trim();
            const value = p.posting ?? p.position ?? p.current_posting ?? "";

            if (key && !postingMap.has(key)) {
                postingMap.set(key, value);
            }
        }
    }

    return postingMap;
}

// Employee rows + posting ને જોડે છે
function combineRows(employees, postingMap) {
    return employees.map(e => {
        const key = String(e.hrpn ?? "").trim();
        return { ...e, current_posting: postingMap.get(key) || "" };
    });
}

// sequential = true  -> Sr No 1,2,3... (Multiple search)
// sequential = false -> database નો sr_no (Single search)
function renderRows(rows, sequential = false) {
    resultsBody.innerHTML = rows.map((r, index) => `
        <tr>
            <td>${escapeHtml(sequential ? index + 1 : r.sr_no)}</td>
            <td>${escapeHtml(r.hrpn)}</td>
            <td>${escapeHtml(r.first_name)}</td>
            <td>${escapeHtml(r.middle_name)}</td>
            <td>${escapeHtml(r.last_name)}</td>
            <td>${escapeHtml(r.dob)}</td>
            <td>${escapeHtml(r.mobile_no)}</td>
            <td>${escapeHtml(r.email)}</td>
            <td>${escapeHtml(r.current_posting || "Posting not found")}</td>
        </tr>
    `).join("");
}

// ======================================================
// 1) SINGLE SEARCH  (HRPN / Mobile / Name)
// ======================================================
async function runSearch() {
    const hrpn = hrpnInput.value.trim();
    const mobile = mobileInput.value.trim();
    const name = nameInput.value.trim();

    resultsBody.innerHTML = "";
    setStatus("Searching...");

    try {
        let query = supabaseClient.from(EMPLOYEE_TABLE).select("*");

        if (hrpn) {
            query = query.ilike("hrpn", `%${hrpn}%`);
        }

        if (mobile) {
            query = query.ilike("mobile_no", `%${mobile}%`);
        }

        if (name) {
            const safeName = name.replace(/[,%()]/g, " ").trim();

            query = query.or(
                `first_name.ilike.%${safeName}%,middle_name.ilike.%${safeName}%,last_name.ilike.%${safeName}%`
            );
        }

        query = query.order("sr_no", { ascending: true }).limit(SINGLE_LIMIT);

        const { data: employees, error } = await query;
        if (error) throw error;

        if (!employees || employees.length === 0) {
            setStatus("No matching employee records found.", "#b91c1c");
            return;
        }

        const hrpns = [...new Set(
            employees.map(e => String(e.hrpn ?? "").trim()).filter(Boolean)
        )];

        const postingMap = await fetchPostingMap(hrpns);
        const rows = combineRows(employees, postingMap);

        setStatus(
            `Found ${rows.length} employee record(s)` +
            (rows.length === SINGLE_LIMIT ? ` (showing first ${SINGLE_LIMIT})` : ""),
            "#15803d"
        );

        renderRows(rows, false);

    } catch (error) {
        showError(error);
    }
}

function clearSearch() {
    hrpnInput.value = "";
    mobileInput.value = "";
    nameInput.value = "";
    resultsBody.innerHTML = "";
    statusEl.textContent = "";
}

// ======================================================
// 2) MULTIPLE HRPN SEARCH
// ======================================================
function setMultiPanel(open) {
    multiSearchContainer.style.display = open ? "flex" : "none";
    toggleMultiBtn.textContent = open ? "Multiple HRPN Off" : "Multiple HRPN";
}

function toggleMultiPanel() {
    const isOpen = multiSearchContainer.style.display === "flex";
    setMultiPanel(!isOpen);
}

async function runMultiSearch() {
    const rawInput = multiHrpnInput.value;

    if (!rawInput.trim()) {
        alert("કૃપા કરીને ઓછામાં ઓછો એક HRPN નંબર દાખલ કરો.");
        return;
    }

    // અલ્પવિરામ, નવી લીટી, ખાલી જગ્યા કે ; થી છૂટા પાડો + ડુપ્લિકેટ દૂર કરો
    const hrpnList = [...new Set(
        rawInput
            .split(/[\n\r,;\s]+/)
            .map(item => item.trim())
            .filter(item => item.length > 0)
    )];

    if (hrpnList.length === 0) {
        setStatus("કોઈ માન્ય HRPN મળ્યો નથી.", "red");
        return;
    }

    setStatus("ડેટા શોધી રહ્યા છીએ... કૃપા કરીને રાહ જુઓ.");
    resultsBody.innerHTML = "";

    try {
        // Step 1: employee ટેબલમાંથી (મોટી યાદી હોય તો ટુકડાઓમાં)
        let employees = [];

        for (const chunk of chunkArray(hrpnList, CHUNK_SIZE)) {
            const { data, error } = await supabaseClient
                .from(EMPLOYEE_TABLE)
                .select("*")
                .in("hrpn", chunk);

            if (error) throw error;
            employees = employees.concat(data || []);
        }

        if (employees.length === 0) {
            setStatus("આપેલ HRPN માટે કોઈ વિગત મળી નથી.", "red");
            return;
        }

        // Step 2: currentposting ટેબલમાંથી
        const postingMap = await fetchPostingMap(
            [...new Set(employees.map(e => String(e.hrpn ?? "").trim()).filter(Boolean))]
        );

        // Step 3: જે ક્રમમાં HRPN લખ્યા હતા તે જ ક્રમમાં ગોઠવો
        const order = new Map(hrpnList.map((h, i) => [h.toLowerCase(), i]));
        employees.sort((a, b) =>
            (order.get(String(a.hrpn ?? "").trim().toLowerCase()) ?? 0) -
            (order.get(String(b.hrpn ?? "").trim().toLowerCase()) ?? 0)
        );

        const rows = combineRows(employees, postingMap);

        // Step 4: ન મળેલા HRPN ની યાદી
        const foundSet = new Set(
            employees.map(e => String(e.hrpn ?? "").trim().toLowerCase())
        );
        const notFound = hrpnList.filter(h => !foundSet.has(h.toLowerCase()));

        let msg = `કુલ ${rows.length} રેકોર્ડ્સ મળ્યા.`;
        if (notFound.length > 0) {
            msg += ` ન મળેલા HRPN (${notFound.length}): ${notFound.join(", ")}`;
        }

        setStatus(msg, notFound.length > 0 ? "#b45309" : "#15803d");
        renderRows(rows, true);

    } catch (error) {
        showError(error);
    }
}

function clearMultiSearch() {
    multiHrpnInput.value = "";
    resultsBody.innerHTML = "";
    statusEl.textContent = "";
}

// ---------- Error handler ----------
function showError(error) {
    console.error("Search error:", error);
    setStatus(
        `Search Error: ${error.message || "Unknown error"}` +
        (error.code ? ` (Code: ${error.code})` : ""),
        "red"
    );
}

// ======================================================
// Event listeners
// ======================================================
searchBtn.addEventListener("click", runSearch);
clearBtn.addEventListener("click", clearSearch);

// Single search ના input માં Enter દબાવતા search થાય
[hrpnInput, mobileInput, nameInput].forEach(el => {
    el.addEventListener("keydown", e => {
        if (e.key === "Enter") runSearch();
    });
});

toggleMultiBtn.addEventListener("click", toggleMultiPanel);
multiSearchBtn.addEventListener("click", runMultiSearch);
multiClearBtn.addEventListener("click", clearMultiSearch);

// શરૂઆતમાં Multiple panel બંધ
setMultiPanel(false);
