// File responsible for initializing and starting Node.js
// and handling incoming HTTP requests.

require("dotenv").config();

const express = require("express");
const authRoutes = require("./routes/auth");
const profileRoutes = require("./routes/profiles");
const portfolioRoutes = require("./routes/portfolios");
const commentRoutes = require("./routes/comments");
const followRoutes = require("./routes/follows");
const favoriteRoutes = require("./routes/favorites");


const { connectDB } = require("./config/db");

const app = express();

app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/profiles", profileRoutes);
app.use("/api/portfolios", portfolioRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/follows", followRoutes);
app.use("/api/favorites", favoriteRoutes);


const PORT = process.env.PORT || 3000;

const startServer = async () => {
    await connectDB();

    app.listen(PORT, "0.0.0.0", () => {
        console.log(`Dossier backend running on port ${PORT}`);
    });
};

startServer();
