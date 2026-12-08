
const allowedFileTypes = {
    "image/jpeg": {
        extension: "jpg",
        directory: "images"
    },
    "image/png": {
        extension: "png",
        directory: "images"
    },
    "image/webp": {
        extension: "webp",
        directory: "images"
    },
    "application/pdf": {
        extension: "pdf",
        directory: "resumes"
    }
};

const validateFile = async (file) => {
    if (!file || !file.buffer || file.buffer.length === 0) {
        return null;
    }

    const { fileTypeFromBuffer } = await import("file-type");

    const detectedType = await fileTypeFromBuffer(file.buffer);

    if (!detectedType) {
        return null;
    }

    const allowedType = allowedFileTypes[detectedType.mime];

    if (!allowedType) {
        return null;
    }

    if (detectedType.mime !== file.mimetype) {
        return null;
    }

    return {
        mimeType: detectedType.mime,
        extension: allowedType.extension,
        directory: allowedType.directory
    };
};


const isValidAssetPath = (category, filename) => {
    const allowedExtensions = {
        images: [".jpg", ".png", ".webp"],
        resumes: [".pdf"]
    };

    const filenameRegex =
        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp|pdf)$/;

    if (
        !["images", "resumes"].includes(category) ||
        typeof filename !== "string" ||
        !filenameRegex.test(filename)
    ) {
        return false;
    }

    const extension = filename.slice(
        filename.lastIndexOf(".")
    );

    return allowedExtensions[category].includes(extension);
};

module.exports = {
    validateFile,
    isValidAssetPath
};
