const multer = require("multer");
const path = require("path");

const storage = multer.memoryStorage();

const upload = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024
    },
    fileFilter(req, file, cb) {

        const allowed = [
            ".pdf",
            ".docx",
            ".doc"
        ];

        const ext = path.extname(file.originalname).toLowerCase();

        if (!allowed.includes(ext)) {
            return cb(new Error("Only PDF and DOCX files are allowed."));
        }

        cb(null, true);
    }
});

module.exports = upload;