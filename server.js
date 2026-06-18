const express = require("express");
const mysql = require("mysql2");
const bodyParser = require("body-parser");
const multer = require("multer");
const path = require("path");
const app = express();
const session = require("express-session");

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));
app.use(session({
    secret: "secretkey",
    resave: false,
    saveUninitialized: true
}));

const db = mysql.createConnection({
host: "localhost",
user: "root",
password: "",
database: "login_system"
});

db.connect((err) => {
if (err) throw err;
console.log("MySQL Connected");
});

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "public/uploads");
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const upload = multer({ storage: storage });

// Login
app.post("/login", (req, res) => {

    const email = req.body.email;
    const password = req.body.password;

    console.log(email, password); 

    const sql = "SELECT * FROM users WHERE email=? AND password=?";

    db.query(sql, [email, password], (err, result) => {

        if (err) {
            console.log(err);
            return res.send("DB Error");
        }

        console.log(result); 

        if (result.length > 0) {

    req.session.user = {
        id: result[0].id,
        username: result[0].username,
        email: result[0].email,
        image: result[0].image
    };

    res.redirect("/dash.html");

} else {

    res.send("Wrong email or password");

}

    });

});
//Register
app.post("/register", upload.single("image"), (req, res) => {

    const { username, email, password } = req.body;
    const image = req.file ? req.file.filename : "";

    // Email format check
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
        return res.send("Invalid Email Format");
    }

    // Password check (letters + numbers + min 6)
    const passwordPattern = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{6,}$/;

    if (!passwordPattern.test(password)) {
        return res.send("Weak Password (letters + numbers, min 6 chars)");
    }

    db.query(
        "INSERT INTO users(username,email,password,image) VALUES(?,?,?,?)",
        [username, email, password, image],
        (err) => {

            if (err) return res.send("Register Error");

            res.redirect("/login.html");
        }
    );

});


// Get Users
app.get("/users", (req, res) => {

db.query("SELECT * FROM users", (err, result) => {

    if (err) {
        return res.json([]);
    }

    res.json(result);

});

});
app.get("/me", (req, res) => {

    if (!req.session.user) {
        return res.status(401).json({ error: "Not logged in" });
    }

    res.json(req.session.user);
});
app.get("/logout", (req, res) => {

    req.session.destroy(() => {

        res.redirect("/login.html");

    });

});
app.get("/users-count", (req, res) => {

    const sql = "SELECT COUNT(*) AS total FROM users";

    db.query(sql, (err, result) => {

        if (err) {
            return res.json({ total: 0 });
        }

        res.json(result[0]);
    });

});
// Add User
app.post("/add-user", upload.single("image"), (req, res) => {

    const { username, email, password } = req.body;
    const image = req.file ? req.file.filename : "";

    db.query(
        "INSERT INTO users(username,email,password,image) VALUES(?,?,?,?)",
        [username, email, password, image],
        (err) => {
            if (err) return res.send("Error");
            res.redirect("/dashboard.html");
        }
    );

});

// Delete User
app.get("/delete-user/:id", (req, res) => {

db.query(
    "DELETE FROM users WHERE id=?",
    [req.params.id],
    (err) => {

        if (err) throw err;

        res.redirect("/dashboard.html");

    }
);

});
// DASHBOARD PAGE
app.get("/dashboard", (req, res) => {
    res.sendFile(__dirname + "/public/dashboard.html");
});

app.listen(3000, () => {
console.log("Server Running on Port 3000");
});


app.post("/update-user", upload.single("image"), (req, res) => {

    console.log(req.body);
    console.log(req.file); // 🔥 debug

    const id = req.body.id;
    const username = req.body.username;
    const email = req.body.email;
    const password = req.body.password;

    let image;

    if (req.file) {
        image = req.file.filename;
    } else {
        image = req.body.oldImage;
    }

    db.query(
        "UPDATE users SET username=?, email=?, password=?, image=? WHERE id=?",
        [username, email, password, image, id],
        (err) => {

            if (err) {
                console.log(err);
                return res.send("Update Error");
            }

            res.redirect("/dashboard.html");
        }
    );
});
    
function viewUser(name, email, image) {

    document.getElementById("mName").innerText = "Name: " + name;
    document.getElementById("mEmail").innerText = "Email: " + email;

    document.getElementById("mImage").src = "/uploads/" + image;

    document.getElementById("userModal").style.display = "block";
}

function closeModal() {
    document.getElementById("userModal").style.display = "none";
}

   app.post("/update-profile", upload.single("image"), (req, res) => {

    const { id, username, email, password, oldImage } = req.body;

    let image = oldImage;

    if (req.file) {
        image = req.file.filename;
    }

    const sql = `
        UPDATE users 
        SET username=?, email=?, password=?, image=? 
        WHERE id=?
    `;

    const values = [
        username,
        email,
        password,
        image,
        id
    ];

    db.query(sql, values, (err) => {
        if (err) {
            console.log(err);
            return res.send("Update Error");
        }

        // session update
        req.session.user.username = username;
        req.session.user.email = email;
        req.session.user.image = image;

        res.redirect("/dash.html");
    });

});

app.get("/shop", (req, res) => {

    db.query("SELECT * FROM shop LIMIT 1", (err, result) => {

        if (err) return res.json({});

        res.json(result[0] || {});
    });

});
app.post("/update-shop", upload.single("logo"), (req, res) => {

    const { shopname, address, phone, email } = req.body;

    let logo;

    if (req.file) {
        logo = req.file.filename;
    } else {
        logo = "";
    }

    // check if shop exists
    db.query("SELECT * FROM shop LIMIT 1", (err, result) => {

        if (err) return res.send("DB Error");

        if (result.length > 0) {

            // UPDATE
            const old = result[0];

            db.query(
                "UPDATE shop SET shopname=?, address=?, phone=?, email=?, logo=? WHERE id=?",
                [
                    shopname,
                    address,
                    phone,
                    email,
                    logo || old.logo,
                    old.id
                ],
                (err2) => {
                    if (err2) return res.send("Update Error");
                    res.redirect("/information.html");
                }
            );

        } else {

            // INSERT
            db.query(
                "INSERT INTO shop(shopname,address,phone,email,logo) VALUES(?,?,?,?,?)",
                [shopname, address, phone, email, logo],
                (err3) => {
                    if (err3) return res.send("Insert Error");
                    res.redirect("/information.html");
                }
            );

        }
    });
});