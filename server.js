import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8080;
const DATA_DIR = path.join(__dirname, 'data');
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');
const CSV_PATH = path.join(DATA_DIR, 'results.csv');
const ADMIN_KEY = process.env.ADMIN_KEY || 'change_me';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

function getClientIp(req){
  const xff = (req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  let ip = xff[0] || req.socket?.remoteAddress || req.ip || '';
  if (ip.startsWith('::ffff:')) ip = ip.replace('::ffff:', '');
  return ip;
}

async function geoLookup(ip){
  try{
    if (!ip || ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('172.16.') || ip === '127.0.0.1' || ip === '::1'){
      return { country: '', city: '' };
    }
    const res = await fetch(`https://ipapi.co/${ip}/json/`, { timeout: 5000 });
    if (!res.ok) throw new Error('geo http error');
    const data = await res.json();
    return { country: data.country_name || '', city: data.city || '' };
  } catch(e){
    return { country: '', city: '' };
  }
}

function csvEscape(val=''){
  const s = String(val ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return `"${s}"`;
}

function readConfig(){
  try{
    const raw = fs.readFileSync(CONFIG_PATH, 'utf-8');
    return JSON.parse(raw);
  }catch(e){
    return { question: 'Loading...', options: [], correctIndex: 0, explanation: '' };
  }
}

app.get('/config', (req,res)=>{
  res.json(readConfig());
});

app.post('/answer', async (req, res)=>{
  try{
    const { name, answerIndex } = req.body || {};
    if (!name || typeof answerIndex !== 'number'){
      return res.status(400).json({ ok:false, error:'name and answerIndex required' });
    }
    const cfg = readConfig();
    const ua = req.headers['user-agent'] || '';
    const ip = getClientIp(req);
    const geo = await geoLookup(ip);

    const correctIndex = Number(cfg.correctIndex || 0);
    const correct = (answerIndex === correctIndex);
    const answerText = cfg.options?.[answerIndex] ?? '';
    const correctText = cfg.options?.[correctIndex] ?? '';
    const ts = new Date().toISOString();

    const row = [
      ts, name, ip, geo.country, geo.city, ua, String(answerIndex), answerText, correct ? 'TRUE':'FALSE'
    ].map(csvEscape).join(',') + '\\n';
    fs.appendFileSync(CSV_PATH, row, 'utf-8');

    const token = process.env.TG_TOKEN;
    const chatId = process.env.TG_CHAT_ID;
    if (token && chatId){
      const text =
`🔔 New Answer
👤 Name: ${name}
🌐 IP: ${ip} (${geo.city || '-'}, ${geo.country || '-'})
🖥️ UA: ${ua}
❓ Q: ${cfg.question}
➡️ Chosen: ${answerText} [${answerIndex}]
✅ Correct: ${correct ? 'YES' : 'NO'}
⏰ Time: ${ts}`;
      try{
        await fetch(\`https://api.telegram.org/bot\${token}/sendMessage\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chatId, text })
        });
      }catch(e){}
    }

    res.json({ ok:true, correct, correctIndex, correctText, explanation: cfg.explanation || '' });
  }catch(e){
    res.status(500).json({ ok:false, error:'server error' });
  }
});

app.post('/admin/config', (req,res)=>{
  const key = req.headers['x-admin-key'];
  if (key !== ADMIN_KEY) return res.status(401).json({ ok:false, error:'unauthorized' });
  const { question, options, correctIndex, explanation } = req.body || {};
  if (!question || !Array.isArray(options) || options.length !== 3 || typeof correctIndex !== 'number'){
    return res.status(400).json({ ok:false, error:'invalid payload' });
  }
  const cfg = { question, options, correctIndex, explanation: explanation || '' };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf-8');
  res.json({ ok:true, saved: cfg });
});

app.get('/admin/results.csv', (req,res)=>{
  const key = req.headers['x-admin-key'];
  if (key !== ADMIN_KEY) return res.status(401).send('unauthorized');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="results.csv"');
  fs.createReadStream(CSV_PATH).pipe(res);
});

app.get('/health', (req,res)=> res.json({ ok:true }));

app.listen(PORT, ()=> console.log('Server running on :' + PORT));
