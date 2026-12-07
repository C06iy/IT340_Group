const winston = require("winston");
const path = require("path");

const logger = winston.createLogger({
    level: "info",

    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
    ),

    transports: [
        new winston.transports.File({
            filename: path.join(__dirname, "../logs/error.log"),
            level: "error",
            maxsize: 5242880,
            maxFiles: 5,
            options: {
                mode: 0o640
            }
        }),

        new winston.transports.File({
            filename: path.join(__dirname, "../logs/combined.log"),
            maxsize: 5242880,
            maxFiles: 5,
            options: {
                mode: 0o640
            }
        }),

        new winston.transports.Console()
    ]
});

module.exports = logger;
