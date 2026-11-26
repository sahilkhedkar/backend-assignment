const express = require("express");
const fs = require("fs");
const path = require("path");
const app = express();
const PORT = 3000;
const customersFile = path.join(__dirname, "customers.json");
app.use(express.json());
app.use(express.static(__dirname));
function readCustomers() {
    if (!fs.existsSync(customersFile)) {
        return [];
    }
    const contents = fs.readFileSync(customersFile, "utf8").replace(/^\uFEFF/, "");
    return JSON.parse(contents);
}
function writeCustomers(customers) {
    fs.writeFileSync(customersFile, `${JSON.stringify(customers, null, 2)}\n`, "utf8");
}
function createCustomerId() {
    const timestamp = Date.now().toString(36).slice(-4).toUpperCase();
    const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `LIB-${timestamp}-${randomPart}`;
}
app.get("/api/customers", (req, res) => {
    res.json(readCustomers());
});
app.post("/api/customers", (req, res) => {
    const { userName, phoneNumber, cupboardPreference, storedAt } = req.body;
    const normalizedPhone = String(phoneNumber || "").replace(/\D/g, "");
    if (!userName || String(userName).trim().length < 2) {
        return res.status(400).json({ message: "Please enter a valid customer name." });
    }
    if (normalizedPhone.length < 7 || normalizedPhone.length > 15) {
        return res.status(400).json({ message: "Please enter a valid phone number." });
    }
    const customers = readCustomers();
    const exists = customers.some((customer) =>
        String(customer.phoneNumber || "").replace(/\D/g, "") === normalizedPhone
    );
    if (exists) {
        return res.status(409).json({ message: "Customer already exists." });
    }
    const customer = {
        customerId: createCustomerId(),
        userName: String(userName).trim(),
        phoneNumber: String(phoneNumber).trim(),
        cupboardPreference: cupboardPreference || {},
        storedAt: storedAt || new Date().toISOString()
    };
    customers.push(customer);
    writeCustomers(customers);
    res.status(201).json({ message: "Customer saved.", customer });
});
app.listen(PORT, () => {
    console.log(`Library Cupboard Designer running at http://localhost:${PORT}`);
});