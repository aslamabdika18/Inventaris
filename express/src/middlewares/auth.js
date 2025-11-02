const jwt = require("jsonwebtoken");
const { errorResponse } = require("../utils/response");

exports.protect = async (req, res, next) => {
  // Skip auth for login & register
  if (req.path === "/login" || req.path === "/register") {
    return next();
  }

  try {
    let token;

    // Get token from header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return errorResponse(res, "Tidak ada akses, silakan login", 401);
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      req.user = {
        id: decoded.id,
        role: decoded.role,
        divisionId: decoded.divisionId,
      };

      next();
    } catch (error) {
      return errorResponse(res, "Token tidak valid atau expired", 401);
    }
  } catch (error) {
    next(error);
  }
};
