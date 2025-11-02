const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log error untuk development
  if (process.env.NODE_ENV === "development") {
    console.error("❌ Error:", err);
  }

  // Prisma Errors
  if (err.code === "P2002") {
    error.message = "Data sudah ada, duplikat tidak diperbolehkan";
    error.statusCode = 400;
  }

  if (err.code === "P2025") {
    error.message = "Data tidak ditemukan";
    error.statusCode = 404;
  }

  // Multer Errors
  if (err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      error.message = "Ukuran file terlalu besar (max 5MB)";
    } else {
      error.message = err.message;
    }
    error.statusCode = 400;
  }

  // JWT Errors
  if (err.name === "JsonWebTokenError") {
    error.message = "Token tidak valid";
    error.statusCode = 401;
  }

  if (err.name === "TokenExpiredError") {
    error.message = "Token sudah expired";
    error.statusCode = 401;
  }

  // Default Error
  res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || "Server Error",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

module.exports = errorHandler;
