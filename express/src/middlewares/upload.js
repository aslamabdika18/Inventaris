const multer = require("multer");
const path = require("path");
const sharp = require("sharp");
const fs = require("fs").promises;

// Multer config untuk memory storage
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png/;
  const extname = allowedTypes.test(
    path.extname(file.originalname).toLowerCase()
  );
  const mimetype = allowedTypes.test(file.mimetype);

  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(new Error("Hanya file gambar (JPG, JPEG, PNG) yang diperbolehkan"));
  }
};

exports.upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5242880,
  },
  fileFilter,
});

// Middleware untuk resize & save image
exports.resizeImage = (width = 800, height = 800) => {
  return async (req, res, next) => {
    if (!req.file) return next();

    try {
      const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}.jpg`;
      const filepath = path.join("uploads", filename);

      // Ensure uploads directory exists
      await fs.mkdir("uploads", { recursive: true });

      // Resize and save image
      await sharp(req.file.buffer)
        .resize(width, height, { fit: "inside" })
        .jpeg({ quality: 80 })
        .toFile(filepath);

      // Attach filepath to request
      req.file.path = filepath;
      req.file.filename = filename;

      next();
    } catch (error) {
      next(error);
    }
  };
};
