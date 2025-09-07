// LaviNova Legit Keys Shop – Node/Express Backend (PayPal + Fake-Key Ausgabe)
const express = require('express');
const fs = require('fs');
const path = require('path');
const session = require('express-session');
const fetch = require('node-fetch');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5173;
const DB_FILE = path.join(__dirname, 'db.json');

if(!fs.existsSync(DB_FILE)){
  fs.writeFileSync(DB_FILE, JSON.stringify({users:[], orders:[]}, null, 2));
}

function readDB(){ return JSON.parse(fs.readFileSync(DB_FILE,'utf8')); }
function writeDB(db){ fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2)); }

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'lavinova_dev_secret',
  resave:false,
  saveUninitialized:false,
}));

// ------ Auth ------
app.post('/api/register', (req,res)=>{
  const {email,password} = req.body||{};
  if(!email || !password || password.length<6) return res.status(400).json({error:'Ungültige Eingaben'});
  const db = readDB();
  if(db.users.find(u=>u.email===email)) return res.status(400).json({error:'E-Mail bereits registriert'});
  db.users.push({email,password}); // Demo: Klartext. Für Produktion: Passwort-Hash!
  writeDB(db);
  res.json({ok:true});
});
app.post('/api/login', (req,res)=>{
  const {email,password} = req.body||{};
  const db=readDB();
  const user = db.users.find(u=>u.email===email && u.password===password);
  if(!user) return res.status(401).json({error:'Login fehlgeschlagen'});
  req.session.user=email;
  res.json({ok:true});
});
function ensureAuth(req,res,next){
  if(!req.session.user) return res.status(401).json({error:'Nicht eingeloggt'});
  next();
}

// ------ Produkte (Preise MUESSEN zum Frontend passen) ------
const PRODUCTS = {
  apex:1.99, warzone:2.49, fortnite:1.49, valorant:1.99, cs2:2.99, r6:1.79,
  pubg:1.69, gta:3.49, tarkov:3.99, fifa25:2.49, apb:0.99, halo:2.19
};

// ------ PayPal Setup ------
const PP_MODE = process.env.PAYPAL_MODE || 'sandbox';
const PP_CLIENT = process.env.PAYPAL_CLIENT_ID || '';
const PP_SECRET = process.env.PAYPAL_CLIENT_SECRET || '';
const PP_BASE = PP_MODE==='live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

async function ppToken(){
  const resp = await fetch(`${PP_BASE}/v1/oauth2/token`,{
    method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:'grant_type=client_credentials',
    // Basic Auth header
    // node-fetch v2: auth via headers Authorization
    headers: {
      'Content-Type':'application/x-www-form-urlencoded',
      'Authorization': 'Basic ' + Buffer.from(`${PP_CLIENT}:${PP_SECRET}`).toString('base64')
    }
  });
  if(!resp.ok){ throw new Error('PayPal Token Fehler'); }
  const data = await resp.json();
  return data.access_token;
}

// ------ Create Order ------
app.post('/api/create-order', ensureAuth, async (req,res)=>{
  try{
    const {id, qty} = req.body||{};
    if(!PRODUCTS[id]) return res.status(400).json({error:'Unbekanntes Produkt'});
    const quantity = Math.max(1, parseInt(qty||1,10));
    const total = (PRODUCTS[id] * quantity).toFixed(2);

    const access = await ppToken();
    const resp = await fetch(`${PP_BASE}/v2/checkout/orders`,{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'Authorization':`Bearer ${access}`
      },
      body: JSON.stringify({
        intent:'CAPTURE',
        purchase_units:[{amount:{currency_code:'EUR', value: total}}],
        application_context:{
          brand_name:'LaviNova',
          return_url:`http://localhost:${PORT}/api/capture-order`,
          cancel_url:`http://localhost:${PORT}/`
        }
      })
    });
    const data = await resp.json();
    const approveLink = (data.links||[]).find(l=>l.rel==='approve');
    res.json({id:data.id, approvalUrl: approveLink?approveLink.href:null});
  }catch(e){
    res.status(500).json({error: e.message||'Fehler beim Erstellen'});
  }
});

// ------ Capture Order ------
function genKey(){
  function block(){ return Math.random().toString(36).slice(2,6).toUpperCase(); }
  return `LAVI-${block()}-${block()}-${block()}`;
}

app.get('/api/capture-order', ensureAuth, async (req,res)=>{
  try{
    const token = req.query.token;
    const access = await ppToken();
    const resp = await fetch(`${PP_BASE}/v2/checkout/orders/${token}/capture`,{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'Authorization':`Bearer ${access}`
      }
    });
    const data = await resp.json();
    // Save order + fake key
    const db=readDB();
    const orderId = data.id || token;
    const key = genKey();
    db.orders.push({orderId, email:req.session.user, key, when: new Date().toISOString()});
    writeDB(db);

    // Show a simple HTML receipt
    res.set('Content-Type','text/html');
    res.send(`<!doctype html><html><head><meta charset="utf-8"><title>Zahlung erfolgreich</title>
      <link rel="stylesheet" href="/styles.css"></head>
      <body class="center"><div class="card" style="max-width:560px">
      <h2>Danke! Zahlung erfolgreich</h2>
      <p>Bestell-ID: <b>${orderId}</b></p>
      <p>Dein Platzhalter‑Key (zeige ihn unserem Team auf Instagram):</p>
      <div class="card" style="text-align:center;font-size:22px;font-weight:800">${key}</div>
      <p>DM an <a href="https://www.instagram.com/lavicheats/" target="_blank">Instagram</a> – dort erhaltet ihr den <b>echten Key</b>.</p>
      <a class="primary" href="/">Zurück zum Shop</a>
      </div></body></html>`);
  }catch(e){
    res.status(500).send('Capture fehlgeschlagen: '+(e.message||''));
  }
});

// ------ Static ------
app.use(express.static(path.join(__dirname,'..','public')));

app.listen(PORT, ()=>{
  console.log('LaviNova Shop läuft auf http://localhost:'+PORT);
});
