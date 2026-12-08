
const multer = require("multer");

// Supported file types
const allowedMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf"
];

// Temporarily store files in memory for validation
const storage = multer.memoryStorage();

// Preliminary file type validation
const fileFilter = (req, file, cb) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
        const error = new Error("Unsupported file type.");
        error.status = 415;

        return cb(error);
    }

    cb(null, true);
};

// Configure Multer
const upload = multer({
    storage,

    fileFilter,

    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 0,
        parts: 2
    }
});

// Handle upload errors
const uploadSingleFile = (req, res, next) => {
    upload.single("file")(req, res, (error) => {
        if (error instanceof multer.MulterError) {
            if (error.code === "LIMIT_FILE_SIZE") {
                return res.status(413).json({
                    message: "File exceeds the 5 MB size limit."
                });
            }

            return res.status(400).json({
                message: "Invalid file upload."
            });
        }

        if (error) {
            return res.status(error.status || 500).json({
                message: error.status === 415
                    ? "Unsupported file type."
                    : "File upload failed."
            });
        }

        if (!req.file) {
            return res.status(400).json({
                message: "No file provided."
            });
        }

        next();
    });
};

module.exports = uploadSingleFile;
