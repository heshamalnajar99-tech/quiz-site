const qText = document.getElementById('qText');
const answersEl = document.getElementById('answers');
const yearEl = document.getElementById('year');
const form = document.getElementById('quizForm');
const statusEl = document.getElementById('status');
const overlayWrong = document.getElementById('overlayWrong');
const overlayRight = document.getElementById('overlayRight');
const showExplain = document.getElementById('showExplain');
const correctTextEl = document.getElementById('correctText');
const explanationEl = document.getElementById('explanation');
const explainDialog = document.getElementById('explainDialog');
const closeRight = document.getElementById('closeRight');

if (yearEl) yearEl.textContent = new Date().getFullYear();

function showError(id, msg=''){
  const el = document.querySelector(`.error[data-for="${id}"]`);
  if (el) el.textContent = msg;
}

async function loadConfig(){
  const res = await fetch('/config');
  const cfg = await res.json();
  qText.textContent = cfg.question;
  answersEl.innerHTML = '';
  cfg.options.forEach((opt, idx)=>{
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'answer-btn';
    btn.textContent = opt;
    btn.addEventListener('click', ()=> submitAnswer(idx, opt));
    answersEl.appendChild(btn);
  });
}

async function submitAnswer(idx, text){
  const name = form.name.value.trim();
  if (!name){ showError('name', 'الاسم مطلوب'); return; }
  showError('name');

  answersEl.querySelectorAll('button').forEach(b => b.disabled = true);
  try{
    const res = await fetch('/answer', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ name, answerIndex: idx })
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'error');
    if (data.correct){
      overlayRight.hidden = false;
    } else {
      overlayWrong.hidden = false;
      showExplain.onclick = ()=>{
        correctTextEl.textContent = data.correctText || '';
        explanationEl.textContent = data.explanation || '';
        explainDialog.showModal();
      };
    }
  } catch(e){
    statusEl.textContent = 'حدث خطأ، حاول مرة أخرى.';
  } finally {
    answersEl.querySelectorAll('button').forEach(b => b.disabled = false);
  }
}

closeRight?.addEventListener('click', ()=> overlayRight.hidden = true);
document.addEventListener('keydown', (e)=>{
  if (e.key === 'Escape'){
    overlayWrong.hidden = true;
    overlayRight.hidden = true;
  }
});

loadConfig();
