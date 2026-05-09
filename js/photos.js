// Photo handling: file → base64 data URL, preview management
const Photos = (() => {
  // Working list of {dataUrl} objects for the current form session
  let _pending = [];

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = (e) => resolve(e.target.result);
      reader.onerror = (e) => reject(e);
      reader.readAsDataURL(file);
    });
  }

  // Resize + compress to keep storage reasonable (~800px wide, 80% quality)
  function resizeDataUrl(dataUrl, maxW = 800) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width  = Math.round(img.width  * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.80));
      };
      img.src = dataUrl;
    });
  }

  async function addFiles(files, previewEl, onUpdate) {
    for (const file of files) {
      const raw = await fileToDataUrl(file);
      const compressed = await resizeDataUrl(raw);
      _pending.push({ dataUrl: compressed });
    }
    renderPreviews(previewEl, onUpdate);
  }

  function renderPreviews(previewEl, onUpdate) {
    previewEl.innerHTML = '';
    _pending.forEach((p, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'photo-thumb-wrap';

      const img = document.createElement('img');
      img.src = p.dataUrl;
      img.alt = 'Herb photo';

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'photo-thumb-del';
      del.innerHTML = '&#x2715;';
      del.setAttribute('aria-label', 'Remove photo');
      del.onclick = () => {
        _pending.splice(i, 1);
        renderPreviews(previewEl, onUpdate);
        if (onUpdate) onUpdate(_pending);
      };

      wrap.appendChild(img);
      wrap.appendChild(del);
      previewEl.appendChild(wrap);
    });
    if (onUpdate) onUpdate(_pending);
  }

  function load(photos) {
    _pending = photos ? [...photos] : [];
  }

  function get() {
    return [..._pending];
  }

  function reset() {
    _pending = [];
  }

  return { addFiles, renderPreviews, load, get, reset };
})();
