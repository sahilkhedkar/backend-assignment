// ---------------------------------------------------------------------------
// Cupboard rendering (shared by the register screen and the main app screen)
// ---------------------------------------------------------------------------
const DOOR_LABELS = { none: "Open", glass: "Double Hinged", sliding: "Sliding", lifting: "Lifting" };
const BOOKS_MARKUP =
    '<span class="book book-a"></span><span class="book book-b"></span>' +
    '<span class="book book-c"></span><span class="book book-d"></span><span class="book book-e"></span>';

function renderCupboard(previewEl, design) {
    if (!previewEl) return;
    const rows = Array.from(
        { length: Number(design.shelvesPerRack) },
        () => `<div class="shelf-row">${BOOKS_MARKUP}</div>`
    ).join("");
    const inside = Array.from(
        { length: Number(design.racks) },
        () => `<div class="rack-column">${rows}</div>`
    ).join("");
    const doors =
        design.doorType === "glass"
            ? '<div class="door-set glass"><div class="visual-door left glass"></div><div class="visual-door right glass"></div></div>'
            : design.doorType === "sliding"
            ? '<div class="door-set sliding"><div class="visual-door left glass"></div><div class="visual-door right glass"></div></div>'
            : design.doorType === "lifting"
            ? '<div class="door-set lifting"><div class="lift-door glass"></div></div>'
            : "";
    previewEl.innerHTML = `<div class="cabinet-shell"><div class="cabinet-interior">${inside}</div>${doors}</div>`;
    previewEl.classList.remove("door-open");
}

// Builds one configurator instance (pill buttons + live preview) scoped to a
// root element. Used twice: once for the registration screen, once for the
// main app screen - same rendering function and markup conventions reused
// both times rather than building a second, different configurator.
function createConfigurator(root) {
    if (!root) return null;

    const design = { racks: "1", shelvesPerRack: "3", doorType: "glass" };
    const preview = root.querySelector(".cupboard-preview");
    const summary = root.querySelector("[data-role='summary']");
    const size = root.querySelector("[data-role='size']");
    const doorLabel = root.querySelector("[data-role='door-label']");

    function render() {
        renderCupboard(preview, design);
        if (summary) {
            summary.textContent = `${design.racks} rack${design.racks === "1" ? "" : "s"} · ${design.shelvesPerRack} shelves · ${DOOR_LABELS[design.doorType]}`;
        }
        if (size) {
            size.textContent = `${design.racks.padStart(2, "0")} × ${design.shelvesPerRack.padStart(2, "0")}`;
        }
        if (doorLabel) {
            doorLabel.textContent = DOOR_LABELS[design.doorType];
        }
    }

    root.querySelectorAll(".choice").forEach((button) => {
        button.addEventListener("click", () => {
            if (button.disabled) return;
            design[button.dataset.group] = button.dataset.value;
            root.querySelectorAll(`[data-group="${button.dataset.group}"]`).forEach((el) => {
                el.classList.toggle("active", el === button);
            });
            render();
        });
    });

    if (preview) {
        const toggleDoors = () => {
            if (design.doorType !== "none") preview.classList.toggle("door-open");
        };
        preview.addEventListener("click", toggleDoors);
        preview.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggleDoors();
            }
        });
    }

    function setState(next) {
        Object.assign(design, next);
        root.querySelectorAll(".choice").forEach((el) => {
            el.classList.toggle("active", String(design[el.dataset.group]) === el.dataset.value);
        });
        render();
    }

    function setLocked(locked) {
        root.querySelectorAll(".choice").forEach((el) => {
            el.disabled = locked;
        });
        root.classList.toggle("is-locked", locked);
    }

    render();

    return {
        getState: () => ({ ...design }),
        setState,
        setLocked
    };
}

// ---------------------------------------------------------------------------
// Screen switching
// ---------------------------------------------------------------------------
function showScreen(name) {
    document.querySelectorAll(".screen").forEach((el) => {
        el.hidden = el.id !== `screen-${name}`;
    });
}

// ---------------------------------------------------------------------------
// Wire everything up once the DOM is ready
// ---------------------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
    const registerConfigurator = createConfigurator(document.querySelector('[data-configurator="register"]'));
    const appConfigurator = createConfigurator(document.querySelector('[data-configurator="app"]'));

    const loginForm = document.querySelector("#login-form");
    const loginMessage = document.querySelector("#login-message");
    const registerForm = document.querySelector("#register-form");
    const registerMessage = document.querySelector("#register-message");

    const welcomeName = document.querySelector("#welcome-name");
    const stateBadge = document.querySelector("#state-badge");
    const editBtn = document.querySelector("#edit-design-btn");
    const saveBtn = document.querySelector("#save-design-btn");
    const cancelBtn = document.querySelector("#cancel-design-btn");
    const saveMessage = document.querySelector("#save-message");
    const logoutBtn = document.querySelector("#logout-btn");

    const accountDetails = document.querySelector("#account-details");
    const accountName = document.querySelector("#account-name");
    const accountPhone = document.querySelector("#account-phone");
    const alterDetailsBtn = document.querySelector("#alter-details-btn");
    const alterForm = document.querySelector("#alter-form");
    const alterMessage = document.querySelector("#alter-message");
    const cancelAlterBtn = document.querySelector("#cancel-alter-btn");
    const deleteAccountBtn = document.querySelector("#delete-account-btn");
    const deleteMessage = document.querySelector("#delete-message");

    let currentCustomer = null;
    let savedPreference = null;

    function setMessage(el, text, isError) {
        if (!el) return;
        el.textContent = text || "";
        el.classList.toggle("error", Boolean(isError));
    }

    function setEditMode(editing) {
        if (editBtn) editBtn.hidden = editing;
        if (saveBtn) saveBtn.hidden = !editing;
        if (cancelBtn) cancelBtn.hidden = !editing;
        if (stateBadge) stateBadge.textContent = editing ? "Editing" : "Saved";
        if (appConfigurator) appConfigurator.setLocked(!editing);
    }

    function showAccountDetails(customer) {
        if (accountName) accountName.textContent = customer.userName;
        if (accountPhone) accountPhone.textContent = customer.phoneNumber;
    }

    function setAlterMode(editing) {
        if (alterForm) alterForm.hidden = !editing;
        if (accountDetails) accountDetails.hidden = editing;
        if (alterDetailsBtn) alterDetailsBtn.hidden = editing;
        if (deleteAccountBtn) deleteAccountBtn.hidden = editing;
    }

    function enterApp(customer) {
        currentCustomer = customer;
        savedPreference = { ...customer.cupboardPreference };
        if (welcomeName) welcomeName.textContent = `Welcome, ${customer.userName}`;
        if (appConfigurator) appConfigurator.setState(savedPreference);
        setEditMode(false);
        setMessage(saveMessage, "", false);
        showAccountDetails(customer);
        setAlterMode(false);
        setMessage(alterMessage, "", false);
        setMessage(deleteMessage, "", false);
        showScreen("app");
    }

    async function checkExistingSession() {
        try {
            const response = await fetch("/api/customers/me");
            if (!response.ok) {
                showScreen("login");
                return;
            }
            const data = await response.json();
            enterApp(data.customer);
        } catch {
            showScreen("login");
        }
    }

    // ---- Login ----
    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const userName = document.querySelector("#login-name").value.trim();
            const phoneNumber = document.querySelector("#login-phone").value.trim();
            setMessage(loginMessage, "", false);
            try {
                const response = await fetch("/api/customers/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ userName, phoneNumber })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Unable to log in.");
                loginForm.reset();
                enterApp(data.customer);
            } catch (error) {
                setMessage(loginMessage, error.message, true);
            }
        });
    }

    // ---- Register ----
    if (registerForm) {
        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const userName = document.querySelector("#register-name").value.trim();
            const phoneNumber = document.querySelector("#register-phone").value.trim();
            setMessage(registerMessage, "", false);
            try {
                const response = await fetch("/api/customers", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        userName,
                        phoneNumber,
                        cupboardPreference: registerConfigurator ? registerConfigurator.getState() : {}
                    })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Unable to create account.");
                registerForm.reset();
                enterApp(data.customer);
            } catch (error) {
                setMessage(registerMessage, error.message, true);
            }
        });
    }

    // ---- Screen navigation ----
    const goToRegister = document.querySelector("#go-to-register");
    const goToLogin = document.querySelector("#go-to-login");
    if (goToRegister) goToRegister.addEventListener("click", () => showScreen("register"));
    if (goToLogin) goToLogin.addEventListener("click", () => showScreen("login"));

    // ---- Edit / Save / Cancel ----
    if (editBtn) editBtn.addEventListener("click", () => setEditMode(true));

    if (cancelBtn) {
        cancelBtn.addEventListener("click", () => {
            if (appConfigurator) appConfigurator.setState(savedPreference);
            setEditMode(false);
            setMessage(saveMessage, "", false);
        });
    }

    if (saveBtn) {
        saveBtn.addEventListener("click", async () => {
            if (!currentCustomer || !appConfigurator) return;
            const cupboardPreference = appConfigurator.getState();
            try {
                const response = await fetch(`/api/customers/${currentCustomer.customerId}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ cupboardPreference })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Unable to save changes.");
                savedPreference = cupboardPreference;
                setMessage(saveMessage, data.message || "Your changes have been saved successfully.", false);
                setEditMode(false);
            } catch (error) {
                setMessage(saveMessage, error.message, true);
            }
        });
    }

    // ---- Alter (change name / phone — writes to the separate altered file) ----
    if (alterDetailsBtn) {
        alterDetailsBtn.addEventListener("click", () => {
            if (!currentCustomer) return;
            document.querySelector("#alter-name").value = currentCustomer.userName;
            document.querySelector("#alter-phone").value = currentCustomer.phoneNumber;
            setMessage(alterMessage, "", false);
            setAlterMode(true);
        });
    }

    if (cancelAlterBtn) {
        cancelAlterBtn.addEventListener("click", () => {
            setAlterMode(false);
            setMessage(alterMessage, "", false);
        });
    }

    if (alterForm) {
        alterForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!currentCustomer) return;
            const userName = document.querySelector("#alter-name").value.trim();
            const phoneNumber = document.querySelector("#alter-phone").value.trim();
            try {
                const response = await fetch(`/api/customers/${currentCustomer.customerId}/alter`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ userName, phoneNumber })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Unable to alter account.");
                currentCustomer = { ...currentCustomer, userName: data.customer.userName, phoneNumber: data.customer.phoneNumber };
                if (welcomeName) welcomeName.textContent = `Welcome, ${currentCustomer.userName}`;
                showAccountDetails(currentCustomer);
                setAlterMode(false);
                setMessage(alterMessage, data.message || "Your details have been altered.", false);
            } catch (error) {
                setMessage(alterMessage, error.message, true);
            }
        });
    }

    // ---- Delete account (single customers.json file) ----
    if (deleteAccountBtn) {
        deleteAccountBtn.addEventListener("click", async () => {
            if (!currentCustomer) return;
            const confirmed = window.confirm("Delete your account? This cannot be undone.");
            if (!confirmed) return;
            try {
                const response = await fetch(`/api/customers/${currentCustomer.customerId}`, {
                    method: "DELETE"
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Unable to delete account.");
                currentCustomer = null;
                savedPreference = null;
                if (loginForm) loginForm.reset();
                setMessage(loginMessage, data.message || "Your account has been deleted.", false);
                showScreen("login");
            } catch (error) {
                setMessage(deleteMessage, error.message, true);
            }
        });
    }

    // ---- Logout ----
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            try {
                await fetch("/api/customers/logout", { method: "POST" });
            } catch {
                // Even if the request fails, still clear the client-side state below.
            }
            currentCustomer = null;
            savedPreference = null;
            if (loginForm) loginForm.reset();
            showScreen("login");
        });
    }

    checkExistingSession();
});
