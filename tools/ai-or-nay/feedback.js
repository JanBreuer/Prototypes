(() => {
  const button = document.createElement('button');
  button.id = 'aonFeedbackOpen';
  button.type = 'button';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', 'aonFeedback');
  button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.8-3.6A7.5 7.5 0 1 1 20 11.5Z"/><path d="M12 8v6m-3-3h6"/></svg><span>Feedback</span>';
  const dialog = document.createElement('dialog');
  dialog.id = 'aonFeedback';
  dialog.setAttribute('aria-labelledby', 'aonFeedbackTitle');
  dialog.innerHTML = '<form><header><h2 id="aonFeedbackTitle"></h2><button type="button" data-close aria-label="Close">×</button></header><label for="aonFeedbackKind" data-copy="kind"></label><select id="aonFeedbackKind"><option value="suggestion" data-copy="suggestion"></option><option value="bug" data-copy="bug"></option></select><label for="aonFeedbackDescription" data-copy="description"></label><textarea id="aonFeedbackDescription" required maxlength="2000" rows="5"></textarea><label for="aonFeedbackFile" data-copy="screenshot"></label><input id="aonFeedbackFile" type="file" accept="image/png,image/jpeg,image/webp"><p class="feedbackHint" data-copy="hint"></p><div data-preview hidden><img alt=""><button type="button" data-remove data-copy="remove"></button></div><p class="feedbackNotice" data-copy="privacy"></p><p data-status role="status" aria-live="polite"></p><footer><button type="button" data-cancel data-copy="cancel"></button><button type="submit" class="primary" data-send data-copy="send"></button></footer></form>';
  document.body.append(button, dialog);
  const form = dialog.querySelector('form'), $ = s => dialog.querySelector(s);
  const file = $('#aonFeedbackFile'), description = $('#aonFeedbackDescription'), kind = $('#aonFeedbackKind'), preview = $('[data-preview]'), status = $('[data-status]'), send = $('[data-send]');
  const copy = {
    de: {title:'Feedback geben',kind:'Art der Meldung',suggestion:'Verbesserungsvorschlag',bug:'Fehler melden',description:'Was können wir verbessern? *',bugDescription:'Was ist passiert? *',screenshot:'Screenshot (optional)',hint:'PNG, JPG oder WebP bis 10 MB. Du kannst einen Screenshot auch einfügen (Strg/⌘ + V).',remove:'Screenshot entfernen',privacy:'Bitte keine vertraulichen Kundendaten, personenbezogenen Daten oder Zugangsdaten mitsenden. Nur diese Meldung und der ausgewählte Screenshot werden übertragen.',cancel:'Abbrechen',send:'Feedback senden',close:'Schließen',placeholder:'Beschreibe deine Idee möglichst konkret.',bugPlaceholder:'Beschreibe die Schritte, das erwartete und das tatsächliche Verhalten.',invalid:'Bitte wähle ein gültiges Bild (PNG, JPG oder WebP, max. 10 MB).',large:'Das Bild ist zu groß oder konnte nicht verarbeitet werden.',processing:'Screenshot wird verarbeitet …',sending:'Wird gesendet …',success:'Danke! Deine Meldung wurde gespeichert.',failure:'Senden fehlgeschlagen. Deine Eingaben bleiben erhalten. Bitte versuche es erneut.',empty:'Bitte gib eine Beschreibung ein.',limit:'Das Feedback-Limit ist erreicht. Bitte versuche es später erneut.',preview:'Vorschau des ausgewählten Screenshots'},
    en: {title:'Give feedback',kind:'Feedback type',suggestion:'Improvement suggestion',bug:'Report a bug',description:'What could we improve? *',bugDescription:'What happened? *',screenshot:'Screenshot (optional)',hint:'PNG, JPG or WebP up to 10 MB. You can also paste a screenshot (Ctrl/⌘ + V).',remove:'Remove screenshot',privacy:'Please do not include confidential client data, personal information or credentials. Only this message and the selected screenshot are transmitted.',cancel:'Cancel',send:'Send feedback',close:'Close',placeholder:'Describe your suggestion as specifically as possible.',bugPlaceholder:'Describe the steps, expected behavior and actual behavior.',invalid:'Please choose a valid PNG, JPG or WebP image (max. 10 MB).',large:'The image is too large or could not be processed.',processing:'Processing screenshot …',sending:'Sending …',success:'Thank you! Your feedback has been saved.',failure:'Sending failed. Your input has been preserved. Please try again.',empty:'Please enter a description.',limit:'The feedback limit has been reached. Please try again later.',preview:'Preview of the selected screenshot'}
  };
  const language = () => window.appLanguage === 'en' ? 'en' : 'de';
  const t = key => copy[language()][key];
  let screenshot = null, loading = false, busy = false, imageVersion = 0, message = '';
  function announce(key='', error=false) { message = key; status.textContent = key ? t(key) : ''; status.classList.toggle('error', error); }
  function updateCopy() {
    button.setAttribute('aria-label', t('title')); button.title = t('title');
    $('#aonFeedbackTitle').textContent = t('title'); $('[data-close]').setAttribute('aria-label', t('close'));
    dialog.querySelectorAll('[data-copy]').forEach(node => { node.textContent = t(node.dataset.copy); });
    $('label[for="aonFeedbackDescription"]').textContent = t(kind.value === 'bug' ? 'bugDescription' : 'description');
    description.placeholder = t(kind.value === 'bug' ? 'bugPlaceholder' : 'placeholder');
    preview.querySelector('img').alt = t('preview');
    if(message) status.textContent = t(message);
  }
  function controls() { send.disabled = busy || loading; file.disabled = busy; kind.disabled = busy; description.disabled = busy; $('[data-remove]').disabled = busy; $('[data-close]').disabled = busy; $('[data-cancel]').disabled = busy; }
  function clearImage() { imageVersion++; loading = false; screenshot = null; file.value = ''; preview.hidden = true; preview.querySelector('img').removeAttribute('src'); controls(); }
  async function addImage(image) {
    clearImage(); announce();
    if(!image || !['image/png','image/jpeg','image/webp'].includes(image.type) || image.size > 10 * 1024 * 1024 || !image.size) { announce('invalid', true); return; }
    const version = ++imageVersion; loading = true; controls(); announce('processing');
    let bitmap;
    try {
      bitmap = await createImageBitmap(image);
      const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
      let scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      for(let attempt=0;attempt<5;attempt++){
        canvas.width = Math.max(1, Math.round(bitmap.width*scale)); canvas.height = Math.max(1, Math.round(bitmap.height*scale));
        ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
        const data = canvas.toDataURL('image/jpeg', 0.8 - attempt*0.1);
        if(data.length <= 240000){if(version !== imageVersion)return;screenshot = data; preview.querySelector('img').src = data; preview.hidden = false; announce(); return;}
        scale *= 0.8;
      }
      throw Error('size');
    } catch { if(version === imageVersion) announce('large', true); }
    finally { bitmap?.close(); if(version === imageVersion){ loading = false; controls(); } }
  }
  button.addEventListener('click', () => { updateCopy(); dialog.showModal(); kind.focus(); });
  $('[data-close]').addEventListener('click', () => dialog.close());
  $('[data-cancel]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', e => { if(busy)e.preventDefault(); });
  dialog.addEventListener('close', () => button.focus());
  kind.addEventListener('change', updateCopy);
  file.addEventListener('change', () => { if(file.files[0])addImage(file.files[0]); });
  $('[data-remove]').addEventListener('click', () => { clearImage(); announce(); file.focus(); });
  dialog.addEventListener('paste', e => { if(busy)return; const image = Array.from(e.clipboardData?.items || []).find(item => item.kind==='file' && item.type.startsWith('image/'))?.getAsFile(); if(image){e.preventDefault();addImage(image);} });
  form.addEventListener('submit', async e => {
    e.preventDefault(); if(busy || loading)return;
    const value = description.value.trim();
    if(!value){announce('empty',true);description.focus();return;}
    busy = true; controls(); announce('sending');
    try {
      const endpoint = location.hostname === 'janbreuer.github.io' ? 'https://ai-or-nay-review.pages.dev/tools/ai-or-nay/api/feedback' : new URL('api/feedback', new URL('./', location.href)).href;
      const response = await fetch(endpoint, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:kind.value,description:value,language:language(),screen:document.body.classList.contains('guideResults')?'results':'assessment',screenshot}),signal:AbortSignal.timeout(15000)});
      if(response.status===429){announce('limit',true);return;}
      if(!response.ok)throw Error('response');
      const result = await response.json(); if(result.ok !== true || typeof result.id !== 'string')throw Error('response');
      form.reset(); clearImage(); updateCopy(); announce('success');
    } catch { announce('failure',true); }
    finally {busy = false; controls();}
  });
  new MutationObserver(updateCopy).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  updateCopy();
})();