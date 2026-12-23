import express from "express";
import { quoteBody } from "../../../packages/contracts/src/index.js";

for (const [port, totalCents] of [
  [Number(process.env.FIXTURE_A_PORT ?? 4101), 1800],
  [Number(process.env.FIXTURE_B_PORT ?? 4102), 2000],
]) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "4kb" }));
  app.get("/healthz", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.get("/", (_req, res) => {
    res.type("html").send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Checkout demo</title>
<style>body{font:18px system-ui;margin:3rem;max-width:34rem}button,input{font:inherit;padding:.5rem;margin:.3rem}strong{display:block;font-size:2rem}</style></head>
<body><h1>Checkout demo</h1><p>Demo product · $20.00</p>
<button data-testid="add-product">Add product</button>
<p id="cart"></p><label for="coupon">Coupon</label>
<input id="coupon" data-testid="coupon"><button data-testid="apply-coupon">Apply coupon</button>
<p>Total</p><strong data-testid="total"></strong>
<script>
const cart = document.getElementById("cart");
const total = document.querySelector('[data-testid="total"]');
const coupon = document.getElementById("coupon");
function render() {
  const added = localStorage.getItem("added") === "yes";
  const applied = localStorage.getItem("coupon") === "SAVE10";
  cart.textContent = added ? "1 item" : "Cart is empty";
  total.textContent = added ? (applied ? "$" + (${totalCents} / 100).toFixed(2) : "$20.00") : "$0.00";
  coupon.value = applied ? "SAVE10" : "";
}
document.querySelector('[data-testid="add-product"]').onclick = () => {
  localStorage.setItem("added", "yes");
  render();
};
document.querySelector('[data-testid="apply-coupon"]').onclick = () => {
  if (coupon.value === "SAVE10") localStorage.setItem("coupon", "SAVE10");
  else localStorage.removeItem("coupon");
  render();
};
render();
</script></body></html>`);
  });
  app.post("/api/quote", (req, res) => {
    if (!quoteBody.safeParse(req.body).success) {
      res.status(400).json({ error: "Invalid demo quote" });
      return;
    }
    res.json({ totalCents });
  });
  app.listen(port, "127.0.0.1", () =>
    console.log(`Fixture listening on ${port}`),
  );
}
