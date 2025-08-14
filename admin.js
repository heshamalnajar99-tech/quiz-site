const statusEl = document.getElementById('adminStatus');
const q = document.getElementById('question');
const opt0 = document.getElementById('opt0');
const opt1 = document.getElementById('opt1');
const opt2 = document.getElementById('opt2');
const explain = document.getElementById('explanation');
const loadBtn = document.getElementById('loadCurrent');
const form = document.getElementById('adminForm');
const downloadCsv = document.getElementById('downloadCsv');
const keyInput = document.getElementById('adminkey');

function getKey(){ return localStorage.getItem('ADMIN_KEY') || ''; }
function setKey(k){ if (k) localStorage.setItem('ADMIN_KEY', k); }
keyInput.addEventListener('change', ()=> setKey(keyInput.value.trim()));

async function loadCurrent(){
  const res = await fetch('/config');
  const cfg = await res.json();
  q.value = cfg.question || '';
  opt0.value = cfg.options?.[0] || '';
  opt1.value = cfg.options?.[1] || '';
  opt2.value = cfg.options?.[2] || '';
  explain.value = cfg.explanation || '';
  statusEl.textContent = 'اختر الإجابة الصحيحة يدويًا من 1-3.';
}
loadBtn.addEventListener('click', loadCurrent);

downloadCsv.addEventListener('click', (e)=>{
  e.preventDefault();
  const key = getKey() || keyInput.value.trim();
  if (!key){ statusEl.textContent='أدخل مفتاح المدير أولًا.'; return; }
  setKey(key);
  fetch('/admin/results.csv', { headers: { 'x-admin-key': key } })
    .then(async res => {
      if (!res.ok) { throw new Error('Unauthorized'); }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'results.csv'; a.click();
      URL.revokeObjectURL(url);
    })
    .catch(err => statusEl.textContent = 'لا يمكن التحميل: ' + err.message);
});

form.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const key = getKey() || keyInput.value.trim();
  if (!key){ statusEl.textContent='أدخل مفتاح المدير.'; return; }
  setKey(key);

  const radios = [...document.querySelectorAll('input[name="correct"]')];
  const sel = radios.find(r => r.checked);
  if (!sel){ statusEl.textContent='حدد الإجابة الصحيحة.'; return; }

  const payload = {
    question: q.value.trim(),
    options: [opt0.value.trim(), opt1.value.trim(), opt2.value.trim()],
    correctIndex: Number(sel.value),
    explanation: explain.value.trim()
  };

  try{
    const res = await fetch('/admin/config', {
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        'x-admin-key': key
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'error');
    statusEl.textContent = 'تم الحفظ بنجاح ✅';
  } catch(e){
    statusEl.textContent = 'فشل الحفظ: ' + e.message;
  }
});
