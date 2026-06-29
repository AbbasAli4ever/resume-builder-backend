const pdf = require("pdf-parse");
const mammoth = require("mammoth");

class DocumentParser {

    async parse(file) {

        if (!file) {
            return "";
        }

        if (file.mimetype === "application/pdf") {

            const data = await pdf(file.buffer);

            return data.text;
        }

        return (
            await mammoth.extractRawText({
                buffer: file.buffer
            })
        ).value;
    }
}

module.exports = new DocumentParser();