import { randomBytes, randomUUID } from "node:crypto";
import { hashSync } from "bcryptjs";
import { z } from "zod";
import { db } from "../lib/db";
const store = db();
if (process.argv[2] === "admin") {
  const email = z.email().parse(process.argv[3]).toLowerCase(),
    password = randomBytes(18).toString("base64url");
  if (store.rows("SELECT id FROM customers WHERE email=?", email).length)
    throw Error(
      "Address already exists. Choose a unique local administrator address.",
    );
  store.run(
    "INSERT INTO customers VALUES(?,?,?,?)",
    randomUUID(),
    email,
    hashSync(password, 12),
    "admin",
  );
  console.log(
    "Local administrator created. Save this generated password privately now.\n" +
      password,
  );
} else {
  store.seed();
  console.log(
    "Database ready. Catalog models",
    store.catalog(true).products.length,
  );
}
