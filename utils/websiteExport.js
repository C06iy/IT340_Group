
const generateHTMLDocument = (htmlContent, cssContent) => {
    const safeCSS = cssContent.replace(/<\/style/gi, "<\\/style");

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <meta http-equiv="Content-Security-Policy"
          content="default-src 'none'; style-src 'unsafe-inline'; img-src data:http://100.87.144.102:3000/api/uploads/public/images/;  base-uri 'none'; form-action 'none'; script-src 'none';">

    <title>Dossier Website</title>

    <style>
        ${safeCSS}

        @media print {
            body {
                margin: 0;
            }
        }
    </style>
</head>
<body>
    ${htmlContent}
</body>
</html>`;
};

module.exports = { generateHTMLDocument };
