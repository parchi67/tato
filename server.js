import express from "express";
import nodemailer from "nodemailer";
import dotenv from "dotenv";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import xss from "xss";
import { reach } from "@hapi/hoek"; // small util we'll use for safe gets




import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carpeta pública opcional
dotenv.config();
const app = express();  // primero declarar app
// Carpeta img accesible públicamente
app.use("/img", express.static(path.join(__dirname, "img")));
app.use(express.static(path.join(__dirname, "public")));
// Rutas de páginas
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "index.html"));
});

app.get("/galeria", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "galeria.html"));
});
app.get("/personal", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "personal.html"));
});

app.get("/servicios", (req, res) => {
  res.sendFile(path.join(__dirname, "views", "servicios.html"));
});

// --- Carga variables de entorno ---
dotenv.config();


const PORT = process.env.PORT || 3000;

// --- Seguridad básica ---
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "img-src": ["'self'", "data:", "https:"],
      "script-src": ["'self'", "'unsafe-inline'"],
      "style-src": ["'self'", "'unsafe-inline'", "https:"],
    },
  },
}));

// Rate limit para el endpoint de envío
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minuto
  max: 5, // 5 envíos por minuto por IP
});

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// --- Página principal y assets minimalistas ---


// --- Endpoint de envío ---
app.post("/enviar-cita", limiter, async (req, res) => {
  try {
    const body = req.body || {};
    const safe = (v) => xss(String(v ?? "").trim()).slice(0, 1000);

    const nombre = safe(reach(body, "nombre"));
    const email = safe(reach(body, "email"));
    const telefono = safe(reach(body, "telefono"));
    const estilo = safe(reach(body, "estilo"));
    const zona = safe(reach(body, "zona"));
    const tamano = safe(reach(body, "tamano"));
    const descripcion = safe(reach(body, "descripcion"));
    const fecha = safe(reach(body, "fecha"));
    const hora = safe(reach(body, "hora"));

    if (!nombre || nombre.length < 2) {
      return res.status(400).json({ message: "Nombre inválido" });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Email inválido" });
    }
    if (!descripcion || descripcion.length < 5) {
      return res.status(400).json({ message: "Describe tu idea con más detalle" });
    }

    // --- Configura el transporte SMTP ---
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 465),
      secure: String(process.env.SMTP_SECURE || "true") === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const toEmail = process.env.RECEIVER_EMAIL || "margaritariosbarrientos@gmail.com";

    const html = `
      <div style="font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;line-height:1.5;color:#111">
        <h2>🖤 Nueva solicitud de cita</h2>
        <p><strong>Nombre:</strong> ${escapeHtml(nombre)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Teléfono:</strong> ${escapeHtml(telefono)}</p>
        <p><strong>Estilo:</strong> ${escapeHtml(estilo)}</p>
        <p><strong>Zona:</strong> ${escapeHtml(zona)}</p>
        <p><strong>Tamaño:</strong> ${escapeHtml(tamano)}</p>
        <p><strong>Fecha/Hora preferida:</strong> ${escapeHtml(fecha || "-")} ${escapeHtml(hora || "")}</p>
        <p><strong>Descripción:</strong><br>${escapeHtml(descripcion).replace(/\n/g,'<br>')}</p>
        <hr>
        <p style="color:#555">Este correo fue enviado automáticamente desde tu web de tatuajes.</p>
      </div>
    `;

    await transporter.sendMail({
      from: {
        name: "Margarita Ink — Web",
        address: process.env.SMTP_USER,
      },
      to: toEmail,
    subject: `Cita reservada — Tatuajes y Piercings`,
      replyTo: email,
      html,
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error("Error enviando cita:", err);
    return res.status(500).json({ message: "No se pudo enviar el correo" });
  }
});

app.listen(PORT, () => {
  console.log(`\n🚀 Margarita Ink corriendo en http://localhost:${PORT}`);
});


// ✅ función de escapeHtml para evitar inyecciones
function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}


/**
 * utils-escape-html.cjs (incrustado virtualmente si no quieres archivo aparte)
 * Si prefieres tenerlo como archivo separado, crea utils-escape-html.cjs con:
 *
 *   function escapeHtml(str=''){
 *     return String(str)
 *       .replaceAll('&','&amp;')
 *       .replaceAll('<','&lt;')
 *       .replaceAll('>','&gt;')
 *       .replaceAll('"','&quot;')
 *       .replaceAll("'",'&#039;');
 *   }
 *   module.exports = { escapeHtml };
 *
 * Como estamos importando desde ESM, puedes convertirlo a .mjs o cambiar el import arriba a:
 *   import { escapeHtml } from "./utils-escape-html.cjs";
 * y en package.json poner: { "type": "module" }
 */
