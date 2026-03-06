import express from "express";

const app = express();

const PORT = process.env.PORT || 4000;

app.get("/", (req, res) => {
  res.json({
    service: "api",
    message: "Hello from Express API behind Traefikdd",
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[api] Listening on port ${PORT}`);
});
