
const sanitizeHtml = require("sanitize-html");

const sanitizeWebsiteHTML = (htmlContent) => {
    return sanitizeHtml(htmlContent, {
        allowedTags: [
            "h1", "h2", "h3", "h4", "h5", "h6",
            "p", "div", "span", "section",
            "header", "footer", "main", "article",
            "nav", "aside",
            "ul", "ol", "li",
            "strong", "b", "em", "i", "u",
            "br", "hr",
            "a", "img",
            "table", "thead", "tbody",
            "tr", "th", "td",
            "blockquote", "pre", "code"
        ],

        allowedAttributes: {
            "*": ["class", "id"],
            a: ["href", "title"],
            img: ["src", "alt", "width", "height"]
        },

        allowedSchemes: ["https", "http", "mailto"],

        allowProtocolRelative: false,

        disallowedTagsMode: "discard"
    });
};

module.exports = { sanitizeWebsiteHTML };
