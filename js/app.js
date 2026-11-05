
const pageContent = document.getElementById("page-content");
const pageTitle = document.getElementById("page-title");

let tableMetadata = [];

const pageNames = {
    dashboard:"Dashboard",
    students:"Students",
    faculty:"Faculty",
    "student-phones":"Student Phones",
    "faculty-phones":"Faculty Phones",
    societies:"Societies",
    memberships:"Memberships",
    leadership:"Leadership",
    applications:"Applications",
    events:"Events",
    "event-venues":"Event Venues",
    "event-faculty":"Event Faculty",
    "event-managers":"Event Managers",
    registrations:"Registrations",
    budgets:"Event Budgets",
    "event-team":"Event Team",
    explorer:"Database Explorer"
};

function createElement(tag,className="",text) {
    const element = document.createElement(tag);

    if(className) element.className = className;
    if(text !== undefined) element.textContent = text;

    return element;
}

function formatValue(value) {
    if(value === null || value === undefined || value === "") {
        return "—";
    }

    return String(value);
}

function showMessage(message,isError=false) {
    pageContent.replaceChildren(
        createElement(
            "div",
            isError ? "error-message" : "loading",
            message
        )
    );
}

function showConnectionStatus(connected) {
    const dot = document.getElementById("connection-dot");
    const text = document.getElementById("connection-text");

    dot.style.background = connected ? "#16a34a" : "#dc2626";
    text.textContent = connected ? "API Connected" : "API Disconnected";
}

async function checkConnection() {
    try {
        await API.health();
        showConnectionStatus(true);
    } catch(error) {
        showConnectionStatus(false);
    }
}

// DASHBOARD

async function loadDashboard() {
    showMessage("Loading dashboard...");

    try {
        const stats = await API.getDashboard();

        pageContent.replaceChildren();

        const statsContainer = createElement("div","stats-grid");

        const statItems = [
            ["Total Students",stats.students],
            ["Faculty Members",stats.faculty],
            ["Societies",stats.societies],
            ["Memberships",stats.memberships],
            ["Events",stats.events],
            ["Applications",stats.applications],
            ["Registrations",stats.registrations],
            ["Budgets",stats.budgets],
            ["Upcoming Events",stats.upcoming_events]
        ];

        statItems.forEach(([label,value]) => {
            const card = createElement("div","stat-card");

            card.append(
                createElement("h2","",formatValue(value)),
                createElement("p","",label)
            );

            statsContainer.appendChild(card);
        });

        pageContent.append(
            createElement("h2","section-heading","Database Overview"),
            statsContainer
        );

    } catch(error) {
        showMessage("Dashboard error: "+error.message,true);
    }
}

// TABLE RENDERING

function renderTable(records,columns,metadata,resource,formArea) {
    const wrapper = createElement("div","table-wrapper");
    const table = document.createElement("table");

    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");

    columns.forEach(column => {
        headerRow.appendChild(createElement("th","",column));
    });

    headerRow.appendChild(createElement("th","","Actions"));

    thead.appendChild(headerRow);

    const tbody = document.createElement("tbody");

    if(records.length === 0) {
        const row = document.createElement("tr");
        const cell = createElement("td","","No records found");

        cell.colSpan = columns.length+1;
        row.appendChild(cell);
        tbody.appendChild(row);

    } else {
        records.forEach(record => {
            const row = document.createElement("tr");

            columns.forEach(column => {
                row.appendChild(
                    createElement("td","",formatValue(record[column]))
                );
            });

            const actions = createElement("td","action-cell");

            const editButton = createElement("button","small-btn edit-btn","Edit");
            const deleteButton = createElement("button","small-btn delete-btn","Delete");

            editButton.addEventListener("click",() => {
                renderRecordForm(
                    formArea,
                    resource,
                    metadata,
                    "edit",
                    record
                );
            });

            deleteButton.addEventListener("click",async () => {
                await deleteRecord(resource,metadata,record);
            });

            actions.append(editButton,deleteButton);
            row.appendChild(actions);

            tbody.appendChild(row);
        });
    }

    table.append(thead,tbody);
    wrapper.appendChild(table);

    return wrapper;
}

// FORM FIELD TYPES

function getInputType(column) {
    const name = column.toLowerCase();

    if(name.includes("email")) return "email";
    if(name.includes("phone")) return "tel";
    if(name.includes("date")) return "date";
    if(name.includes("time")) return "time";

    if(
        name === "sid" ||
        name === "event_id" ||
        name === "budget_id" ||
        name === "leadership_id" ||
        name === "graduation_year" ||
        name === "duration" ||
        name === "budget_required" ||
        name === "budget_approved"
    ) {
        return "number";
    }
    if(name === "start_time") return "time";

    return "text";
}

// ADD / EDIT FORM

function renderRecordForm(container,resource,metadata,mode,record=null) {
    container.replaceChildren();

    const isEdit = mode === "edit";

    const panel = createElement("div","form-panel");

    const heading = createElement(
        "h2",
        "section-heading",
        isEdit ? "Edit Record" : "Add New Record"
    );

    const form = document.createElement("form");
    form.className = "record-form";

    metadata.columns.forEach(column => {
        const group = createElement("div","form-group");

        const label = createElement("label","",column);
        const input = document.createElement("input");

        input.type = getInputType(column);
        input.name = column;
        input.placeholder = `Enter ${column}`;
        if(input.type === "number") {
            input.step = "any";
        }

        if(input.type === "time") {
            input.step = "1";
        }

        const isPrimaryKey = metadata.primary_key.includes(column);

        if(isEdit && isPrimaryKey) {
            input.value = formatValue(record[column]) === "—"
                ? ""
                : String(record[column]);

            input.disabled = true;
            input.title = "Primary keys cannot be changed here";

        } else if(isEdit) {
            input.value = record[column] ?? "";
        }

        group.append(label,input);
        form.appendChild(group);
    });

    const error = createElement("p","form-error");

    const buttons = createElement("div","form-buttons");

    const submitButton = createElement(
        "button",
        "primary-btn",
        isEdit ? "Save Changes" : "Add Record"
    );

    submitButton.type = "submit";

    const cancelButton = createElement(
        "button",
        "secondary-btn",
        "Cancel"
    );

    cancelButton.type = "button";
    cancelButton.addEventListener("click",() => {
        container.replaceChildren();
    });

    buttons.append(submitButton,cancelButton);
    form.append(error,buttons);

    form.addEventListener("submit",async event => {
        event.preventDefault();

        const data = {};

        metadata.columns.forEach(column => {
            if(isEdit && metadata.primary_key.includes(column)) {
                return;
            }

            const input = form.elements.namedItem(column);
            const value = input.value.trim();

            // Empty values are omitted so database defaults can apply.
            if(value !== "") {
                data[column] = value;
            }
        });

        submitButton.disabled = true;
        submitButton.textContent = "Saving...";

        try {
            if(isEdit) {
                const key = {};

                metadata.primary_key.forEach(column => {
                    key[column] = record[column];
                });

                if(Object.keys(data).length === 0) {
                    throw new Error("No fields to update");
                }

                await API.updateRecord(resource,key,data);

            } else {
                await API.addRecord(resource,data);
            }

            container.replaceChildren();
            await loadResource(resource);

        } catch(error) {

            const message = createElement(
                "p",
                "form-error",
                error.message
            );

            form.querySelector(".form-error").replaceWith(message);

            submitButton.disabled = false;
            submitButton.textContent = isEdit
                ? "Save Changes"
                : "Add Record";
        }
    });

    panel.append(heading,form);
    container.appendChild(panel);
}

// DELETE

async function deleteRecord(resource,metadata,record) {
    const key = {};

    metadata.primary_key.forEach(column => {
        key[column] = record[column];
    });

    const description = metadata.primary_key
        .map(column => `${column}: ${record[column]}`)
        .join("\n");

    if(!confirm(`Delete this record?\n\n${description}`)) {
        return;
    }

    try {
        await API.deleteRecord(resource,key);
        await loadResource(resource);

    } catch(error) {
        alert("Delete failed: "+error.message);
    }
}

// LOAD ANY RELATION

async function loadResource(resource) {
    showMessage("Loading records...");

    try {
        const metadata = tableMetadata.find(
            item => item.resource === resource
        );

        if(!metadata) {
            throw new Error("Relation not found");
        }

        const records = await API.getRecords(resource);

        pageContent.replaceChildren();

        const heading = createElement(
            "h2",
            "section-heading",
            metadata.table
        );

        const info = createElement(
            "p",
            "table-info",
            `${records.length} records · ${metadata.columns.length} columns`
        );

        const toolbar = createElement("div","table-toolbar");

        const addButton = createElement(
            "button",
            "primary-btn",
            "+ Add Record"
        );

        const refreshButton = createElement(
            "button",
            "secondary-btn",
            "Refresh"
        );

        const formArea = createElement("div","");

        addButton.addEventListener("click",() => {
            renderRecordForm(
                formArea,
                resource,
                metadata,
                "add"
            );

            formArea.scrollIntoView({
                behavior:"smooth",
                block:"start"
            });
        });

        refreshButton.addEventListener("click",() => {
            loadResource(resource);
        });

        toolbar.append(addButton,refreshButton);

        const table = renderTable(
            records,
            metadata.columns,
            metadata,
            resource,
            formArea
        );

        pageContent.append(
            heading,
            info,
            toolbar,
            formArea,
            table
        );

    } catch(error) {
        showMessage("Could not load records: "+error.message,true);
    }
}

// DATABASE EXPLORER

async function loadExplorer() {
    showMessage("Loading database structure...");

    try {
        if(tableMetadata.length === 0) {
            tableMetadata = await API.getTables();
        }

        pageContent.replaceChildren();

        const heading = createElement(
            "h2",
            "section-heading",
            "All Database Relations"
        );

        const table = document.createElement("table");
        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");

        [
            "Resource",
            "Database Table",
            "Columns",
            "Primary Key",
            "Records",
            "Action"
        ].forEach(label => {
            headerRow.appendChild(createElement("th","",label));
        });

        thead.appendChild(headerRow);

        const tbody = document.createElement("tbody");

        tableMetadata.forEach(item => {
            const row = document.createElement("tr");

            const values = [
                item.resource,
                item.table,
                item.columns.join(", "),
                item.primary_key.join(", "),
                item.record_count
            ];

            values.forEach(value => {
                row.appendChild(createElement("td","",String(value)));
            });

            const actionCell = document.createElement("td");
            const button = createElement("button","small-btn edit-btn","Open");

            button.addEventListener("click",() => {
                navigate(item.resource);
            });

            actionCell.appendChild(button);
            row.appendChild(actionCell);

            tbody.appendChild(row);
        });

        table.append(thead,tbody);

        const wrapper = createElement("div","table-wrapper");
        wrapper.appendChild(table);

        pageContent.append(heading,wrapper);

    } catch(error) {
        showMessage("Could not load database: "+error.message,true);
    }
}

// NAVIGATION

async function navigate(page) {
    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === page
        );
    });

    pageTitle.textContent = pageNames[page] || page;

    if(page === "dashboard") {
        await loadDashboard();
    } else if(page === "explorer") {
        await loadExplorer();
    } else {
        await loadResource(page);
    }
}

// INITIALIZATION

document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click",() => {
        navigate(button.dataset.page);
    });
});

async function initializeApp() {
    try {
        tableMetadata = await API.getTables();

        showConnectionStatus(true);
        await navigate("dashboard");

    } catch(error) {
        showConnectionStatus(false);

        showMessage(
            "Cannot connect to backend. Check Apache, MySQL and the API URL.",
            true
        );
    }
}

initializeApp();
