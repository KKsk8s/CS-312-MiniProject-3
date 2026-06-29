const express = require("express");
const bodyParser = require("body-parser");
const session = require("express-session");
const db = require("./db");   // PostgreSQL connection

const app = express();

app.set("view engine", "ejs");
app.use(express.static("public"));
app.use(bodyParser.urlencoded({ extended: true }));

// Session setup
app.use(session({
  secret: "secret-key",
  resave: false,
  saveUninitialized: false
}));

// Redirect to signin if not logged in
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.redirect("/signin");
  }
  next();
}

// SIGNUP
app.get("/signup", (req, res) => {
  res.render("signup");
});

app.post("/signup", async (req, res) => {
  const { user_id, password, name } = req.body;

  const check = await db.query("SELECT * FROM users WHERE user_id=$1", [user_id]);

  if (check.rows.length > 0) {
    return res.send("User ID already taken. Try another.");
  }

  await db.query(
    "INSERT INTO users (user_id, password, name) VALUES ($1,$2,$3)",
    [user_id, password, name]
  );

  res.redirect("/signin");
});

// SIGNIN
app.get("/signin", (req, res) => {
  res.render("signin");
});

app.post("/signin", async (req, res) => {
  const { user_id, password } = req.body;

  const result = await db.query(
    "SELECT * FROM users WHERE user_id=$1 AND password=$2",
    [user_id, password]
  );

  if (result.rows.length === 0) {
    return res.send("Incorrect user_id or password.");
  }

  req.session.user = result.rows[0];
  res.redirect("/");
});

// LOGOUT
app.get("/logout", (req, res) => {
    req.session.destroy(() => {
        res.redirect("/");
    });
});

// HOME PAGE
app.get("/", async (req, res) => {
  const blogs = await db.query("SELECT * FROM blogs ORDER BY date_created DESC");
  res.render("home", { blogPosts: blogs.rows, user: req.session.user });
});

// CREATE POST
app.post("/create", requireLogin, async (req, res) => {
  const { title, text } = req.body;
  const user = req.session.user;

  await db.query(
    "INSERT INTO blogs (creator_user_id, creator_name, title, body) VALUES ($1,$2,$3,$4)",
    [user.user_id, user.name, title, text]
  );

  res.redirect("/");
});

// DELETE POST
app.get("/delete/:id", requireLogin, async (req, res) => {
  const blog_id = req.params.id;
  const user = req.session.user;

  const blog = await db.query("SELECT * FROM blogs WHERE blog_id=$1", [blog_id]);

  if (blog.rows.length === 0) return res.send("Blog not found.");

  if (blog.rows[0].creator_user_id !== user.user_id) {
    return res.send("You cannot delete someone else's blog.");
  }

  await db.query("DELETE FROM blogs WHERE blog_id=$1", [blog_id]);
  res.redirect("/");
});

// EDIT PAGE
app.get("/edit/:id", requireLogin, async (req, res) => {
  const blog_id = req.params.id;
  const blog = await db.query("SELECT * FROM blogs WHERE blog_id=$1", [blog_id]);

  if (blog.rows.length === 0) return res.send("Blog not found.");

  res.render("edit", { blogPost: blog.rows[0], user: req.session.user });
});

// HANDLE EDIT
app.post("/edit/:id", requireLogin, async (req, res) => {
  const blog_id = req.params.id;
  const { title, text } = req.body;
  const user = req.session.user;

  const blog = await db.query("SELECT * FROM blogs WHERE blog_id=$1", [blog_id]);

  if (blog.rows.length === 0) return res.send("Blog not found.");

  if (blog.rows[0].creator_user_id !== user.user_id) {
    return res.send("You cannot edit someone else's blog.");
  }

  await db.query(
    "UPDATE blogs SET title=$1, body=$2 WHERE blog_id=$3",
    [title, text, blog_id]
  );

  res.redirect("/");
});

// SERVER
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));