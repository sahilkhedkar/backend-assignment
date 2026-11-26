const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = 3000;
// Exp 2 and Exp 3 share the same primary customer records file.
const customersFile = path.join(__dirname, "..", "exp2", "customers.json");
// ADD, UPDATE and DELETE all read/write this single file.
// ALTER (changing a customer's own name/phone) writes to this separate file
// instead, so customers.json is never touched by an alter operation.
const alteredFile = path.join(__dirname, "customers_altered.json");

app.use(express.json());
app.use(express.static(__dirname));

// ---------------------------------------------------------------------------
// JSON file storage (no database of any kind)
// ---------------------------------------------------------------------------
function readCustomers() {
    if (!fs.existsSync(customersFile)) {
        return [];
    }
    return JSON.parse(fs.readFileSync(customersFile, "utf8"));
}
function writeCustomers(customers) {
    fs.writeFileSync(customersFile, `${JSON.stringify(customers, null, 2)}\n`, "utf8");
}
// The altered file starts as a copy of customers.json the first time an
// alter happens, then evolves independently from there.
function readAltered() {
    if (fs.existsSync(alteredFile)) {
        return JSON.parse(fs.readFileSync(alteredFile, "utf8"));
    }
    return readCustomers().map((customer) => ({ ...customer }));
}
function writeAltered(customers) {
    fs.writeFileSync(alteredFile, `${JSON.stringify(customers, null, 2)}\n`, "utf8");
}
function createCustomerId() {
    const timestamp = Date.now().toString(36).slice(-4).toUpperCase();
    const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `LIB-${timestamp}-${randomPart}`;
}
function normalizePhone(phoneNumber) {
    return String(phoneNumber || "").replace(/\D/g, "");
}
function normalizeName(name) {
    return String(name || "").trim().toLowerCase();
}
// Only ever send back the fields a client should see for a customer -
// never anything that could leak other customers or internal session data.
function publicCustomer(customer) {
    const { customerId, userName, phoneNumber, cupboardPreference, storedAt, updatedAt, alteredAt } = customer;
    return { customerId, userName, phoneNumber, cupboardPreference, storedAt, updatedAt, alteredAt };
}

// ---------------------------------------------------------------------------
// Minimal in-memory session store.
// Sessions are login state, not persistent customer data, so - per the
// "JSON files only, no database" rule for customer data - they are kept in
// memory only and are simply lost (logging everyone out) on server restart.
// ---------------------------------------------------------------------------
const sessions = new Map(); // token -> customerId

function parseCookies(req) {
    const header = req.headers.cookie;
    const cookies = {};
    if (!header) return cookies;
    header.split(";").forEach((pair) => {
        const index = pair.indexOf("=");
        if (index === -1) return;
        const key = pair.slice(0, index).trim();
        const value = pair.slice(index + 1).trim();
        cookies[key] = decodeURIComponent(value);
    });
    return cookies;
}
function createSession(res, customerId) {
    const token = crypto.randomBytes(24).toString("hex");
    sessions.set(token, customerId);
    res.setHeader("Set-Cookie", `lc_session=${token}; HttpOnly; Path=/; SameSite=Lax`);
}
function destroySession(req, res) {
    const { lc_session: token } = parseCookies(req);
    if (token) sessions.delete(token);
    res.setHeader("Set-Cookie", "lc_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0");
}
function getSessionCustomerId(req) {
    const { lc_session: token } = parseCookies(req);
    if (!token) return null;
    return sessions.get(token) || null;
}
function requireAuth(req, res, next) {
    const customerId = getSessionCustomerId(req);
    if (!customerId) {
        return res.status(401).json({ message: "Please log in to continue." });
    }
    req.customerId = customerId;
    next();
}

// ---------------------------------------------------------------------------
// Create account
// ---------------------------------------------------------------------------
app.post("/api/customers", (req, res) => {
    const { userName, phoneNumber, cupboardPreference } = req.body;
    const normalizedPhone = normalizePhone(phoneNumber);

    if (!userName || String(userName).trim().length < 2) {
        return res.status(400).json({ message: "Please enter a valid customer name." });
    }
    if (normalizedPhone.length < 7 || normalizedPhone.length > 15) {
        return res.status(400).json({ message: "Please enter a valid phone number." });
    }

    const customers = readCustomers();
    const duplicate = customers.some(
        (customer) => normalizePhone(customer.phoneNumber) === normalizedPhone
    );
    if (duplicate) {
        return res.status(409).json({
            message: "An account with this phone number already exists. Please log in instead."
        });
    }

    const customer = {
        customerId: createCustomerId(),
        userName: String(userName).trim(),
        phoneNumber: String(phoneNumber).trim(),
        cupboardPreference: cupboardPreference || {},
        storedAt: new Date().toISOString()
    };
    customers.push(customer);
    writeCustomers(customers);

    createSession(res, customer.customerId);
    res.status(201).json({ message: "Account created.", customer: publicCustomer(customer) });
});

// ---------------------------------------------------------------------------
// Log in with name + phone number
// ---------------------------------------------------------------------------
app.post("/api/customers/login", (req, res) => {
    const { userName, phoneNumber } = req.body;
    const normalizedName = normalizeName(userName);
    const normalizedPhone = normalizePhone(phoneNumber);

    const customers = readCustomers();
    const customer = customers.find(
        (candidate) =>
            normalizeName(candidate.userName) === normalizedName &&
            normalizePhone(candidate.phoneNumber) === normalizedPhone
    );

    if (!customer) {
        return res.status(404).json({
            message: "Customer not found. Please check your name and phone number or create a new account."
        });
    }

    createSession(res, customer.customerId);
    res.json({ message: "Login successful.", customer: publicCustomer(customer) });
});

// ---------------------------------------------------------------------------
// Return only the signed-in customer's own record
// ---------------------------------------------------------------------------
app.get("/api/customers/me", requireAuth, (req, res) => {
    const customers = readCustomers();
    const customer = customers.find((candidate) => candidate.customerId === req.customerId);
    if (!customer) {
        destroySession(req, res);
        return res.status(401).json({ message: "Please log in to continue." });
    }
    res.json({ customer: publicCustomer(customer) });
});

// ---------------------------------------------------------------------------
// Update the signed-in customer's own preferences only
// ---------------------------------------------------------------------------
app.put("/api/customers/:customerId", requireAuth, (req, res) => {
    if (req.params.customerId !== req.customerId) {
        return res.status(403).json({ message: "You can only update your own account." });
    }

    const customers = readCustomers();
    const index = customers.findIndex((candidate) => candidate.customerId === req.customerId);
    if (index === -1) {
        return res.status(404).json({ message: "Customer not found." });
    }

    const { cupboardPreference } = req.body;
    if (cupboardPreference) {
        customers[index].cupboardPreference = cupboardPreference;
    }
    customers[index].updatedAt = new Date().toISOString();
    writeCustomers(customers);

    res.json({
        message: "Your changes have been saved successfully.",
        customer: publicCustomer(customers[index])
    });
});

// ---------------------------------------------------------------------------
// DELETE — remove the signed-in customer's own account.
// Operates on the single customers.json file, same as add/update.
// ---------------------------------------------------------------------------
app.delete("/api/customers/:customerId", requireAuth, (req, res) => {
    if (req.params.customerId !== req.customerId) {
        return res.status(403).json({ message: "You can only delete your own account." });
    }

    const customers = readCustomers();
    const index = customers.findIndex((candidate) => candidate.customerId === req.customerId);
    if (index === -1) {
        return res.status(404).json({ message: "Customer not found." });
    }

    customers.splice(index, 1);
    writeCustomers(customers);
    destroySession(req, res);

    res.json({ message: "Your account has been deleted." });
});

// ---------------------------------------------------------------------------
// ALTER — change the signed-in customer's own name/phone number.
// Unlike add/update/delete, this does NOT write to customers.json. It reads
// (or starts) a separate customers_altered.json file and writes the result
// there, so the original customers.json is never modified by an alter.
// ---------------------------------------------------------------------------
app.post("/api/customers/:customerId/alter", requireAuth, (req, res) => {
    if (req.params.customerId !== req.customerId) {
        return res.status(403).json({ message: "You can only alter your own account." });
    }

    const { userName, phoneNumber } = req.body;
    const normalizedPhone = normalizePhone(phoneNumber);

    if (!userName || String(userName).trim().length < 2) {
        return res.status(400).json({ message: "Please enter a valid customer name." });
    }
    if (normalizedPhone.length < 7 || normalizedPhone.length > 15) {
        return res.status(400).json({ message: "Please enter a valid phone number." });
    }

    const altered = readAltered();
    const duplicate = altered.some(
        (candidate) =>
            candidate.customerId !== req.customerId &&
            normalizePhone(candidate.phoneNumber) === normalizedPhone
    );
    if (duplicate) {
        return res.status(409).json({
            message: "An account with this phone number already exists in the altered records."
        });
    }

    let index = altered.findIndex((candidate) => candidate.customerId === req.customerId);
    if (index === -1) {
        // First time this particular customer has been altered since the
        // altered file was created - pull their current record in from
        // customers.json so nothing is lost.
        const baseCustomers = readCustomers();
        const baseCustomer = baseCustomers.find((candidate) => candidate.customerId === req.customerId);
        if (!baseCustomer) {
            return res.status(404).json({ message: "Customer not found." });
        }
        altered.push({ ...baseCustomer });
        index = altered.length - 1;
    }

    altered[index].userName = String(userName).trim();
    altered[index].phoneNumber = String(phoneNumber).trim();
    altered[index].alteredAt = new Date().toISOString();
    writeAltered(altered);

    res.json({
        message: "Your details have been altered and saved to a new file.",
        customer: publicCustomer(altered[index])
    });
});

// ---------------------------------------------------------------------------
// Log out
// ---------------------------------------------------------------------------
app.post("/api/customers/logout", (req, res) => {
    destroySession(req, res);
    res.json({ message: "Logged out." });
});

app.listen(PORT, () => {
    console.log(`Library Cupboard Designer running at http://localhost:${PORT}`);
});
