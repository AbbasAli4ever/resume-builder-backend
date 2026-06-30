const pdf = require("pdf-parse");
const mammoth = require("mammoth");
const path = require("path");

class DocumentParser {

    async extract(file) {

        if (!file) return "";

        const ext = path.extname(file.originalname).toLowerCase();

        if (ext === ".pdf") {

            const data = await pdf(file.buffer);

            return data.text;

        }

        if (ext === ".docx") {

            const data = await mammoth.extractRawText({
                buffer: file.buffer
            });

            return data.value;

        }

        throw new Error("Unsupported document.");

    }

}

module.exports = new DocumentParser();