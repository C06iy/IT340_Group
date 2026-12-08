// Utility functions for website URL generation and validation

const isValidSlug = (slug) => {
    if (typeof slug !== "string") {
        return false;
    }

    const slugRegex = /^[a-z0-9_]{4,15}$/;

    return slugRegex.test(slug);
};


const generateSlug = (username) => {
    if (typeof username !== "string") {
        throw new Error("Invalid username.");
    }

    const slug = username.toLowerCase().trim();

    if (!isValidSlug(slug)) {
        throw new Error("Unable to generate a valid website slug.");
    }

    return slug;
};


module.exports = {
    isValidSlug,
    generateSlug
};
