
const express = require("express");
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const authenticateToken = require("../middleware/authMiddleware");
const uploadSingleFile = require("../middleware/uploadMiddleware");
const { uploadLimiter } = require("../middleware/rateLimiter");


const {
    validateFile,
    isValidAssetPath
} = require("../utils/validateFile");


const logger = require("../config/logger");

const router = express.Router();

const uploadRoot = path.join(__dirname, "..", "uploads");

// Upload a picture or resume
router.post(
    "/",
    authenticateToken,
    uploadLimiter,
    uploadSingleFile,
    async (req, res) => {
        const userId = req.auth.userId;

        try {
            let fileInfo;

            try {
                fileInfo = await validateFile(req.file);
            } catch (error) {
                logger.warn("File validation failed", {
                    userId
                });

                return res.status(415).json({
                    message: "Invalid or unreadable file."
                });
            }

            if (!fileInfo) {
                return res.status(415).json({
                    message: "Invalid or unsupported file."
                });
            }

            const filename =
                `${crypto.randomUUID()}.${fileInfo.extension}`;

            const directory = path.join(
                uploadRoot,
                fileInfo.directory,
                String(userId)
            );

            await fs.mkdir(directory, {
                recursive: true,
                mode: 0o750
            });

            const filePath = path.join(directory, filename);

            await fs.writeFile(filePath, req.file.buffer, {
                mode: 0o640,
                flag: "wx"
            });

            logger.info("File uploaded successfully", {
                userId,
                filename,
                mimeType: fileInfo.mimeType,
                size: req.file.size
            });

            return res.status(201).json({
                message: "File uploaded successfully.",
                file: {
                    filename,
                    type: fileInfo.mimeType,
                    category: fileInfo.directory,
                    size: req.file.size,
	            url: `/api/uploads/${fileInfo.directory}/${filename}`
                }
            });

        } catch (error) {
            logger.error("File upload failed", {
                userId,
                errorCode: error.code
            });

            return res.status(500).json({
                message: "Unable to upload file."
            });
        }
    }
);



router.get(
    "/:category/:filename",
    authenticateToken,
    async (req, res) => {
        const userId = req.auth.userId;
        const { category, filename } = req.params;

        const allowedCategories = ["images", "resumes"];

        const filenameRegex =
            /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp|pdf)$/;

        if (
            !allowedCategories.includes(category) ||
            !filenameRegex.test(filename)
        ) {
            return res.status(400).json({
                message: "Invalid file request."
            });
        }

        const extension = path.extname(filename);

        const allowedExtensions = {
            images: [".jpg", ".png", ".webp"],
            resumes: [".pdf"]
        };

        if (!allowedExtensions[category].includes(extension)) {
            return res.status(400).json({
                message: "Invalid file category."
            });
        }

        const filePath = path.join(
            uploadRoot,
            category,
            String(userId),
            filename
        );

        try {
            const stats = await fs.stat(filePath);

            if (!stats.isFile()) {
                return res.status(404).json({
                    message: "File not found."
                });
            }

            res.setHeader("X-Content-Type-Options", "nosniff");
            res.setHeader("Cache-Control", "private, no-store");
            res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");

            logger.info("File retrieved", {
                userId,
                filename,
                category
            });

            if (category === "resumes") {
                return res.download(filePath);
            }

            return res.sendFile(filePath);

        } catch (error) {
            if (error.code === "ENOENT") {
                return res.status(404).json({
                    message: "File not found."
                });
            }

            logger.error("File retrieval failed", {
                userId,
                errorCode: error.code
            });

            return res.status(500).json({
                message: "Unable to retrieve file."
            });
        }
    }
);


router.post(
    "/publish/:category/:filename",
    authenticateToken,
    uploadLimiter,
    async (req, res) => {
        const userId = req.auth.userId;
        const { category, filename } = req.params;

        const filenameRegex =
            /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp|pdf)$/;

        const allowedExtensions = {
            images: [".jpg", ".png", ".webp"],
            resumes: [".pdf"]
        };

        if (
            !["images", "resumes"].includes(category) ||
            !filenameRegex.test(filename) ||
            !allowedExtensions[category].includes(
                path.extname(filename)
            )
        ) {
            return res.status(400).json({
                message: "Invalid file request."
            });
        }

        const source = path.join(
            uploadRoot,
            category,
            String(userId),
            filename
        );

        const publicDirectory = path.join(
            uploadRoot,
            "public",
            category,
            String(userId)
        );

        const destination = path.join(
            publicDirectory,
            filename
        );

        try {
            await fs.mkdir(publicDirectory, {
                recursive: true,
                mode: 0o750
            });

            await fs.copyFile(source, destination);
            await fs.chmod(destination, 0o640);

            logger.info("Asset published successfully", {
                userId,
                category,
                filename
            });

            return res.status(200).json({
                message: "File is now public.",
                url: `/api/uploads/public/${category}/${userId}/${filename}`
            });

        } catch (error) {
            if (error.code === "ENOENT") {
                return res.status(404).json({
                    message: "File not found."
                });
            }

            logger.error("Asset publication failed", {
                userId,
                errorCode: error.code
            });

            return res.status(500).json({
                message: "Unable to publish file."
            });
        }
    }
);



router.get(
    "/public/:category/:userId/:filename",
    async (req, res) => {
        const { category, userId, filename } = req.params;

        if (
            !isValidAssetPath(category, filename) ||
            !/^[1-9]\d*$/.test(userId) ||
            !Number.isSafeInteger(Number(userId))
        ) {
            return res.status(400).json({
                message: "Invalid file request."
            });
        }

        const filePath = path.join(
            uploadRoot,
            "public",
            category,
            userId,
            filename
        );

        try {
            const stats = await fs.stat(filePath);

            if (!stats.isFile()) {
                return res.status(404).json({
                    message: "File not found."
                });
            }

            res.setHeader(
                "X-Content-Type-Options",
                "nosniff"
            );

            res.setHeader(
                "Cache-Control",
                "no-store"
            );

            res.setHeader(
                "Content-Security-Policy",
                "default-src 'none'; sandbox"
            );

            res.setHeader(
                "Cross-Origin-Resource-Policy",
                "cross-origin"
            );

            const handleError = (error) => {
                if (!error) return;

                if (res.headersSent) {
                    return res.destroy();
                }

                return res.status(
                    error.status === 404 ? 404 : 500
                ).json({
                    message: "Unable to retrieve file."
                });
            };

            if (category === "resumes") {
                return res.download(
                    filePath,
                    "resume.pdf",
                    handleError
                );
            }

            return res.sendFile(filePath, handleError);

        } catch (error) {
            if (error.code === "ENOENT") {
                return res.status(404).json({
                    message: "File not found."
                });
            }

            logger.error("Public asset retrieval failed", {
                errorCode: error.code
            });

            return res.status(500).json({
                message: "Unable to retrieve file."
            });
        }
    }
);



router.delete(
    "/publish/:category/:filename",
    authenticateToken,
    uploadLimiter,
    async (req, res) => {
        const userId = req.auth.userId;
        const { category, filename } = req.params;

        if (!isValidAssetPath(category, filename)) {
            return res.status(400).json({
                message: "Invalid file request."
            });
        }

        const filePath = path.join(
            uploadRoot,
            "public",
            category,
            String(userId),
            filename
        );

        try {
            await fs.unlink(filePath);

            logger.info("Asset unpublished successfully", {
                userId,
                category,
                filename
            });

            return res.status(200).json({
                message: "File is no longer public."
            });

        } catch (error) {
            if (error.code === "ENOENT") {
                return res.status(404).json({
                    message: "Published file not found."
                });
            }

            logger.error("Asset unpublishing failed", {
                userId,
                errorCode: error.code
            });

            return res.status(500).json({
                message: "Unable to unpublish file."
            });
        }
    }
);



module.exports = router;
