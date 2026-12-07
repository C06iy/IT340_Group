require("dotenv").config();

const express = require("express");
const uploadRoutes = require("../routes/uploads");

const app = express();

app.use("/api/uploads", uploadRoutes);

app.listen(3001, "127.0.0.1", () => {
    console.log("Upload test server running on port 3001");
});
