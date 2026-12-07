// File responsible for initializing and starting Node.js
// and handling incoming HTTP requests.

require("dotenv").config();

const express = require("express");
const authRoutes = require("./routes/auth");
const externalSearchRoutes = require("./routes/externalSearch");
const portfolioRoutes = require("./routes/portfolios");
const commentRoutes = require("./routes/comments");
const followRoutes = require("./routes/follows");
const favoriteRoutes = require("./routes/favorites");
const helmet = require("helmet");
const cors = require("cors");
const logger = require("./config/logger");
const websiteRoutes = require("./routes/websites");

const { connectDB } = require("./config/db");

const uploadRoutes = require("./routes/uploads");


const app = express();

app.set("trust proxy", "100.72.82.21");

// Security headers
app.use(helmet());

// Allow requests from the frontend
app.use(cors({
    origin: "http://100.72.82.21",
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));


app.use((req, res, next) => {
    const start = Date.now();

    res.on("finish", () => {
        logger.info("HTTP request", {
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            durationMs: Date.now() - start
        });
    });

    next();
});

app.use(express.json({ limit: "512kb" }));

app.use("/api/auth", authRoutes);
app.use("/api/profiles", externalSearchRoutes);
app.use("/api/portfolios", portfolioRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/follows", followRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/websites", websiteRoutes);
app.use("/api/uploads", uploadRoutes);

const PORT = process.env.PORT || 3000;

const startServer = async () => {
    try {
        await connectDB();

        logger.info("PostgreSQL connection successful");

        app.listen(PORT, "0.0.0.0", () => {
            logger.info("Dossier backend started", {
                port: PORT
            });
        });

    } catch (error) {
        logger.error("Backend startup failed", {
            errorCode: error.code || "UNKNOWN"
        });

        process.exitCode = 1;
    }
};

startServer();
