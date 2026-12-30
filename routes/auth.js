const express = require("express");
const authController = require("../controllers/auth");
const User = require("../models/user");
const { check, body } = require("express-validator");

const router = express.Router();

router.get("/login", authController.getLogin);

router.get("/signup", authController.getSignup);

router.get("/reset", authController.getReset);
router.get("/reset/:token", authController.getNewPassword);

router.post("/login", authController.postLogin);

router.post(
  "/signup",
  [
    check("email")
      .isEmail()
      .withMessage("Please enter a valid email")
      .custom((value, { req }) => {
        return User.findOne({ email: value }).then((userDoc) => {
          if (userDoc) {
            return Promise.reject(
              "Email exists already! Please pick a different one.",
            );
          }
        });
      }),
    body(
      "password",
      "Please enter a password with only numbers and texts. It should be at least 8 characters.",
    )
      .isLength({ min: 5 })
      .isAlphanumeric(),
    body("confirmPassword").custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error("Passwords have to match!");
      }
      return true;
    }),
  ],
  authController.postSignup,
);

router.post("/logout", authController.postLogout);

router.post("/reset", authController.postReset);
router.post("/new-password", authController.postNewPassword);

module.exports = router;
