const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const nodemailer = require("nodemailer");
const User = require("../models/user");
const { validationResult } = require("express-validator");

let transporterPromise;

const getTransporter = () => {
  if (!transporterPromise) {
    transporterPromise = nodemailer.createTestAccount().then((account) =>
      nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: {
          user: account.user,
          pass: account.pass,
        },
      }),
    );
  }
  return transporterPromise;
};

const getFlashMessage = (req, type) => {
  const messages = req.flash(type);
  return messages.length ? messages[0] : null;
};

exports.getLogin = (req, res) => {
  res.render("auth/login", {
    path: "/login",
    pageTitle: "Login",
    errorMessage: getFlashMessage(req, "error"),
    successMessage: getFlashMessage(req, "success"),
  });
};

exports.getSignup = (req, res) => {
  res.render("auth/signup", {
    path: "/signup",
    pageTitle: "Signup",
    errorMessage: getFlashMessage(req, "error"),
    successMessage: getFlashMessage(req, "success"),
    oldInput: {
      email: "",
      password: "",
      confirmPassword: "",
    },
    validationErrors: [],
  });
};

exports.postLogin = async (req, res, next) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body.password || "");
    const user = await User.findOne({ email });
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      console.log(errors.array());
      return res.status(422).render("auth/login", {
        path: "/login",
        pageTitle: "Login",
        errorMessage: errors.array()[0].msg,
        successMessage: getFlashMessage(req, "success"),
        oldInput: {
          email: email,
          password: password,
        },
        validationErrors: errors.array(),
      });
    }

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(422).render("auth/login", {
        path: "/login",
        pageTitle: "Login",
        errorMessage: "Invalid email or password.",
        successMessage: getFlashMessage(req, "success"),
        oldInput: {
          email: email,
          password: password,
        },
        validationErrors: [],
      });
    }

    await new Promise((resolve, reject) => {
      req.session.regenerate((err) => (err ? reject(err) : resolve()));
    });
    req.session.isLoggedIn = true;
    req.session.userId = user._id.toString();

    await new Promise((resolve, reject) => {
      req.session.save((err) => (err ? reject(err) : resolve()));
    });
    res.redirect("/");
  } catch (err) {
    next(err);
  }
};

exports.postSignup = async (req, res, next) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body.password || "");
    const confirmPassword = String(req.body.confirmPassword || "");
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      console.log(errors.array());
      return res.status(422).render("auth/signup", {
        path: "/signup",
        pageTitle: "Signup",
        errorMessage: errors.array()[0].msg,
        successMessage: getFlashMessage(req, "success"),
        oldInput: {
          email: email,
          password: password,
          confirmPassword: req.body.confirmPassword,
        },
        validationErrors: errors.array(),
      });
    }

    if (!email || !password) {
      req.flash("error", "Enter an email address and password.");
      return res.redirect("/signup");
    }
    if (password !== confirmPassword) {
      req.flash("error", "Passwords do not match.");
      return res.redirect("/signup");
    }
    if (password.length < 8) {
      req.flash("error", "Use a password with at least 8 characters.");
      return res.redirect("/signup");
    }

    const user = new User({
      email,
      password: await bcrypt.hash(password, 12),
      cart: { items: [] },
    });
    await user.save();
    req.flash("success", "Your account was created. You can now log in.");
    res.redirect("/login");
  } catch (err) {
    next(err);
  }
};

exports.postLogout = (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("connect.sid");
    res.redirect("/");
  });
};

exports.getReset = (req, res) => {
  res.render("auth/reset", {
    path: "/reset",
    pageTitle: "Reset Password",
    errorMessage: getFlashMessage(req, "error"),
    successMessage: getFlashMessage(req, "success"),
  });
};

exports.postReset = async (req, res, next) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const user = await User.findOne({ email });

    if (!user) {
      req.flash("error", "No account with that email was found.");
      return res.redirect("/reset");
    }

    const token = crypto.randomBytes(32).toString("hex");
    user.resetToken = token;
    user.resetTokenExpiration = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const resetUrl = `${req.protocol}://${req.get("host")}/reset/${token}`;
    const transporter = await getTransporter();
    const info = await transporter.sendMail({
      from: "My Shop <test@example.com>",
      to: user.email,
      subject: "Password reset",
      text: `Use this link within one hour to reset your password: ${resetUrl}`,
      html: `<p>Use this link within one hour to reset your password:</p><p><a href="${resetUrl}">Reset password</a></p>`,
    });

    console.log(
      "Ethereal reset email preview:",
      nodemailer.getTestMessageUrl(info),
    );
    req.flash(
      "success",
      "A reset email preview is available in the server console.",
    );
    res.redirect("/reset");
  } catch (err) {
    next(err);
  }
};

exports.getNewPassword = async (req, res, next) => {
  try {
    const user = await User.findOne({
      resetToken: req.params.token,
      resetTokenExpiration: { $gt: new Date() },
    });
    if (!user) {
      req.flash("error", "That password reset link is invalid or expired.");
      return res.redirect("/reset");
    }

    res.render("auth/new-password", {
      path: "/reset",
      pageTitle: "Choose a new password",
      userId: user._id.toString(),
      passwordToken: req.params.token,
      errorMessage: getFlashMessage(req, "error"),
    });
  } catch (err) {
    next(err);
  }
};

exports.postNewPassword = async (req, res, next) => {
  try {
    const password = String(req.body.password || "");
    const confirmPassword = String(req.body.confirmPassword || "");

    if (password.length < 8 || password !== confirmPassword) {
      req.flash(
        "error",
        password !== confirmPassword
          ? "Passwords do not match."
          : "Use a password with at least 8 characters.",
      );
      return res.redirect(
        `/reset/${encodeURIComponent(req.body.passwordToken)}`,
      );
    }

    const user = await User.findOne({
      _id: req.body.userId,
      resetToken: req.body.passwordToken,
      resetTokenExpiration: { $gt: new Date() },
    });
    if (!user) {
      req.flash("error", "That password reset link is invalid or expired.");
      return res.redirect("/reset");
    }

    user.password = await bcrypt.hash(password, 12);
    user.resetToken = undefined;
    user.resetTokenExpiration = undefined;
    await user.save();

    req.flash("success", "Your password was changed. Please log in.");
    res.redirect("/login");
  } catch (err) {
    next(err);
  }
};
